import type { User } from '@repo/prisma'
import type { AuthenticatedUser } from 'types/auth'
import type { CodedError, RequestMeta } from 'types/server'

import { OrmService } from 'database'
import { sqlStateOf } from 'database/sql-error'
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { AuditAction, UserRole, UserStatus } from '@repo/prisma'
import { AuditLogService } from 'modules/audit-log/audit-log.service'
import { LoggerService, requestFields } from 'common/logger/logger.service'
import { splitName, toAuthenticatedUser } from './user.mapper'

const isUniqueViolation = (error: unknown): boolean =>
	(error as CodedError)?.code === 'P2002' || sqlStateOf(error) === '23505'

@Injectable()
export class UserAccountService {
	constructor(
		private readonly orm: OrmService,
		private readonly logger: LoggerService,
		private readonly auditLog: AuditLogService,
	) {}

	private get users() {
		return this.orm.db.orm.public.User
	}

	findByFirebaseUid(firebaseUid: string, meta?: RequestMeta): Promise<User | null> {
		return this.logger.timed(
			'User lookup',
			UserAccountService.name,
			{ ...requestFields(meta), firebaseUid },
			() => this.users.where({ firebaseUid }).first(),
			{ result: user => ({ userId: user?.id }) },
		)
	}

	async syncFirebaseUser(user: AuthenticatedUser, meta?: RequestMeta): Promise<AuthenticatedUser> {
		const existing = await this.findByFirebaseUid(user.firebaseUid, meta)

		// POST /auth/login skips the guard's status check, so refuse here, before anything is written.
		if (existing) this.assertActive(existing)

		const dbUser = existing
			? await this.updateFromFirebase(existing, user, meta)
			: await this.createFromFirebase(user, meta)

		await this.auditLog.log({
			action: AuditAction.LOGIN,
			entity: 'User',
			entityId: dbUser.id,
			actorId: dbUser.id,
			actorName: dbUser.displayName || dbUser.email,
			requestId: meta?.requestId,
		})

		return toAuthenticatedUser(dbUser)
	}

	// The row was read a moment ago, so a missing one means it was deleted in between. Prisma 7 raised
	// its not found error here, which the API answered with 404.
	private ensureFound(user: User | null): User {
		if (!user) throw new NotFoundException('Requested record was not found.')

		return user
	}

	// Same status and sentence as FirebaseAuthGuard, so the admin shows one message for both.
	private assertActive(user: User): void {
		if (user.status !== UserStatus.ACTIVE)
			throw new UnauthorizedException('Your account is inactive.')
	}

	private async createFromFirebase(user: AuthenticatedUser, meta?: RequestMeta): Promise<User> {
		const fields = { ...requestFields(meta), firebaseUid: user.firebaseUid }
		const { firstName, lastName } = splitName(user.displayName)

		try {
			return await this.logger.timed(
				'User creation',
				UserAccountService.name,
				fields,
				() =>
					this.users.create({
						lastName,
						firstName,
						email: user.email,
						provider: user.provider,
						lastLoginAt: new Date(),
						photoUrl: user.photoUrl ?? '',
						firebaseUid: user.firebaseUid,
						role: user.role ?? UserRole.USER,
						emailVerified: user.emailVerified,
						displayName: user.displayName ?? '',
						status: user.status ?? UserStatus.ACTIVE,
					}),
				{ result: created => ({ userId: created.id }), expected: isUniqueViolation },
			)
		} catch (error) {
			if (!isUniqueViolation(error)) throw error

			this.logger.warn(
				'Concurrent user creation detected (P2002), falling back to user update',
				UserAccountService.name,
				fields,
			)

			const existing = await this.findByFirebaseUid(user.firebaseUid, meta)

			if (!existing) throw error

			this.assertActive(existing)

			return this.updateFromFirebase(existing, user, meta)
		}
	}

	private updateFromFirebase(
		existing: User,
		user: AuthenticatedUser,
		meta?: RequestMeta,
	): Promise<User> {
		const displayName = user.displayName?.trim()
		const name = displayName ? splitName(displayName) : undefined

		return this.logger.timed(
			'User update',
			UserAccountService.name,
			{ ...requestFields(meta), firebaseUid: user.firebaseUid, userId: existing.id },
			async () =>
				this.ensureFound(
					await this.users.where({ id: existing.id }).updateFirst({
						...(displayName && { displayName, ...name }),
						...(user.photoUrl && { photoUrl: user.photoUrl }),
						provider: user.provider,
						lastLoginAt: new Date(),
						emailVerified: user.emailVerified,
					}),
				),
		)
	}
}
