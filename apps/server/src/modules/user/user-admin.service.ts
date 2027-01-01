import type { User } from '@repo/prisma'
import type { ApiResponse, PaginatedList, UserListCounts, UserRecord } from 'types/api'
import type { CodedError, RequestMeta, UserCountFilter, UserUpdateData } from 'types/server'
import type { UpdateRequest } from 'firebase-admin/auth'

import { OrmService } from 'database'
import { QueryUserDto } from './dto/query-user.dto'
import { withPrismaRetry } from 'database/prisma-retry'
import { FirebaseService } from 'firebase/firebase.service'
import { createdAtRange } from 'common/utils/date-range.util'
import { AdminCreateUserDto, AdminUpdateUserDto } from './user.dto'
import { AuditLogService } from 'modules/audit-log/audit-log.service'
import { successResponse } from 'common/interfaces/api-response.interface'
import { LoggerService, requestFields } from 'common/logger/logger.service'
import { AuditAction, AuthProvider, UserRole, UserStatus, or } from '@repo/prisma'
import { containsPattern, escapeLike } from 'common/utils/like.util'
import { splitName, toUserRecord } from './user.mapper'
import {
	BadRequestException,
	ConflictException,
	Injectable,
	NotFoundException,
} from '@nestjs/common'

@Injectable()
export class UserAdminService {
	constructor(
		private readonly orm: OrmService,
		private readonly logger: LoggerService,
		private readonly firebase: FirebaseService,
		private readonly auditLog: AuditLogService,
	) {}

	private get users() {
		return this.orm.db.orm.public.User
	}

	private async countWhere(filter: UserCountFilter) {
		return (await this.users.where(filter).aggregate(a => ({ count: a.count() }))).count
	}

	async adminFindAll(query: QueryUserDto): Promise<PaginatedList<UserRecord> & UserListCounts> {
		const { page, limit, role, status, from, to, sortBy, sortOrder } = query
		const keyword = query.search?.trim()
		const search = keyword ? containsPattern(keyword) : undefined
		const createdAt = createdAtRange(from, to)

		const matching = this.users
			.with(q => role && q.where({ role }))
			.with(q => status && q.where({ status }))
			.with(q => createdAt?.gte && q.where(u => u.createdAt.gte(createdAt.gte as Date)))
			.with(q => createdAt?.lte && q.where(u => u.createdAt.lte(createdAt.lte as Date)))
			.with(
				q =>
					search !== undefined &&
					q.where(u => or(u.email.ilike(search), u.displayName.ilike(search))),
			)

		const [users, total, adminCount, activeAdminCount, editorCount, activeCount] =
			await Promise.all([
				matching
					.orderBy([
						u => (sortOrder === 'desc' ? u[sortBy].desc() : u[sortBy].asc()),
						u => u.id.asc(),
					])
					.offset((page - 1) * limit)
					.limit(limit)
					.all(),
				matching.aggregate(a => ({ total: a.count() })).then(counted => counted.total),
				this.countWhere({ role: UserRole.ADMIN }),
				this.countWhere({ role: UserRole.ADMIN, status: UserStatus.ACTIVE }),
				this.countWhere({ role: UserRole.EDITOR }),
				this.countWhere({ status: UserStatus.ACTIVE }),
			])

		return {
			items: users.map(toUserRecord),
			adminCount,
			activeAdminCount,
			editorCount,
			activeCount,
			pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
		}
	}

	async findOne(id: string): Promise<ApiResponse<UserRecord>> {
		const user = await this.findByIdOrThrow(id)

		return successResponse(toUserRecord(user), 'User retrieved successfully.')
	}

	async adminCreate(
		dto: AdminCreateUserDto,
		meta?: RequestMeta,
		actorId?: string,
	): Promise<ApiResponse<UserRecord>> {
		this.logger.info('Admin user creation started', UserAdminService.name, {
			...requestFields(meta),
			email: dto.email,
		})

		if (dto.password !== (dto.confirmPassword ?? dto.password))
			throw new BadRequestException('Passwords do not match')

		const email = dto.email.trim()

		const existing = await this.users.where(u => u.email.ilike(escapeLike(email))).first()

		if (existing) throw new ConflictException('A user with this email already exists')

		const firebaseUser = await this.firebaseCall('Failed to create user in Firebase', () =>
			this.firebase.createUser({
				email,
				password: dto.password,
				displayName: dto.fullName.trim(),
				phoneNumber: dto.phoneNumber?.trim() || undefined,
				emailVerified: true,
			}),
		)

		try {
			const user = await withPrismaRetry(() =>
				this.users.create({
					firebaseUid: firebaseUser.uid,
					email,
					displayName: dto.fullName.trim(),
					...splitName(dto.fullName),
					provider: AuthProvider.PASSWORD,
					role: dto.role,
					status: dto.status ?? UserStatus.ACTIVE,
					emailVerified: true,
				}),
			)

			await this.auditLog.log({
				action: AuditAction.CREATE,
				entity: 'User',
				entityId: user.id,
				newData: user,
				actorId,
			})

			return successResponse(toUserRecord(user), 'User created successfully.')
		} catch (error) {
			await this.firebase.deleteUser(firebaseUser.uid)

			throw error
		}
	}

	async adminUpdate(
		id: string,
		dto: AdminUpdateUserDto,
		meta?: RequestMeta,
		actorId?: string,
	): Promise<ApiResponse<UserRecord>> {
		const user = await this.findByIdOrThrow(id)

		this.logger.info('Admin user update started', UserAdminService.name, {
			...requestFields(meta),
			userId: user.id,
		})

		await this.assertRoleChangeAllowed(user, dto, actorId)

		const data = this.userUpdateData(dto)
		const firebaseUpdate = this.firebaseUpdateData(dto)

		if (Object.keys(firebaseUpdate).length > 0)
			await this.firebaseCall('Failed to update user in Firebase', () =>
				this.firebase.updateUser(user.firebaseUid, firebaseUpdate),
			)

		// Switching an account off, or setting a new password, ends every device it is signed in on.
		const endsEveryDevice =
			Boolean(dto.password) || (dto.status !== undefined && dto.status !== UserStatus.ACTIVE)

		if (endsEveryDevice)
			await this.firebaseCall('Failed to end the sessions in Firebase', () =>
				this.firebase.revokeRefreshTokens(user.firebaseUid),
			)

		const updatedUser = this.ensureFound(
			await withPrismaRetry(() => this.users.where({ id }).updateFirst(data)),
		)

		if (endsEveryDevice)
			await this.orm.db.orm.public.Session.where({ userId: id, revoked: false }).updateAll({
				revoked: true,
				revokedAt: new Date(),
				revokedBy: actorId ?? null,
			})

		await this.auditLog.log({
			action: AuditAction.UPDATE,
			entity: 'User',
			entityId: id,
			oldData: user,
			newData: updatedUser,
			actorId,
		})

		return successResponse(toUserRecord(updatedUser), 'User updated successfully.')
	}

	async adminDelete(id: string, actorId?: string): Promise<User> {
		if (actorId && id === actorId)
			throw new BadRequestException('Administrators cannot delete their own account')

		const user = await this.findByIdOrThrow(id)

		if (user.role === UserRole.ADMIN)
			await this.assertAnotherActiveAdmin(
				id,
				'Cannot delete the last remaining active administrator',
			)

		try {
			await this.firebase.deleteUser(user.firebaseUid)
		} catch (error) {
			const err = error as CodedError
			if (err?.code !== 'auth/user-not-found')
				throw new BadRequestException(err?.message || 'Failed to delete user in Firebase')
		}

		const deleted = this.ensureFound(
			await withPrismaRetry(() => this.users.where({ id }).deleteFirst()),
		)

		await this.auditLog.log({
			action: AuditAction.DELETE,
			entity: 'User',
			entityId: id,
			oldData: user,
			actorId,
		})

		return deleted
	}

	private async assertRoleChangeAllowed(
		user: User,
		dto: AdminUpdateUserDto,
		actorId?: string,
	): Promise<void> {
		const losesAdmin = dto.role !== undefined && dto.role !== UserRole.ADMIN
		const losesActive = dto.status !== undefined && dto.status !== UserStatus.ACTIVE

		if (actorId === user.id && losesAdmin)
			throw new BadRequestException('Administrators cannot demote their own account')

		if (actorId === user.id && losesActive)
			throw new BadRequestException('Administrators cannot deactivate their own account')

		if (user.role === UserRole.ADMIN && (losesAdmin || losesActive))
			await this.assertAnotherActiveAdmin(
				user.id,
				'Cannot demote or deactivate the last remaining active administrator',
			)
	}

	private userUpdateData(dto: AdminUpdateUserDto): UserUpdateData {
		const fullName = dto.fullName?.trim()

		return {
			...(fullName && { displayName: fullName, ...splitName(fullName) }),
			...(dto.role && { role: dto.role }),
			...(dto.status && { status: dto.status }),
		}
	}

	private firebaseUpdateData(dto: AdminUpdateUserDto): UpdateRequest {
		const fullName = dto.fullName?.trim()

		return {
			...(fullName && { displayName: fullName }),
			...(dto.phoneNumber !== undefined && { phoneNumber: dto.phoneNumber?.trim() || null }),
			...(dto.password && { password: dto.password }),
		}
	}

	private async findByIdOrThrow(id: string): Promise<User> {
		return this.ensureFound(await this.users.where({ id }).first())
	}

	private ensureFound(user: User | null): User {
		if (!user) throw new NotFoundException('User not found')

		return user
	}

	private async assertAnotherActiveAdmin(id: string, message: string): Promise<void> {
		const { count: others } = await this.users
			.where({ role: UserRole.ADMIN, status: UserStatus.ACTIVE })
			.where(u => u.id.neq(id))
			.aggregate(a => ({ count: a.count() }))

		if (others === 0) throw new BadRequestException(message)
	}

	private async firebaseCall<T>(fallback: string, call: () => Promise<T>): Promise<T> {
		try {
			return await call()
		} catch (error) {
			throw new BadRequestException((error as Error)?.message || fallback)
		}
	}
}
