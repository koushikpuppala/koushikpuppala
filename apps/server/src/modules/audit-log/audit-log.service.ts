import type { AuditLogCreateParams, AuditLogEntry, AuditLogParams } from 'types/server'

import { Injectable } from '@nestjs/common'
import { createdAtRange } from 'common/utils/date-range.util'
import { OrmService } from 'database/orm.service'
import { asJson } from 'common/utils/json.util'
import { containsPattern, escapeLike } from 'common/utils/like.util'
import { QueryAuditLogDto } from './dto/query-audit-log.dto'
import { or } from '@repo/prisma'
import { LoggerService } from 'common/logger/logger.service'
import { requestContextStorage } from 'common/context/request-context'
import { ApiResponse, successResponse } from 'common/interfaces/api-response.interface'

const isValidUuid = (id?: string): boolean => {
	if (!id) return false

	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
}

const looksLikeEmail = (value?: string | null): value is string => !!value?.includes('@')

@Injectable()
export class AuditLogService {
	constructor(
		private readonly orm: OrmService,
		private readonly logger: LoggerService,
	) {}

	private get users() {
		return this.orm.db.orm.public.User
	}

	private async findActor(actorId?: string, actorName?: string) {
		if (actorId)
			return await this.users
				.whereUnique({ id: actorId })
				.select('id', 'displayName', 'email')
				.first()

		if (looksLikeEmail(actorName))
			return await this.users
				.where(u => u.email.ilike(escapeLike(actorName)))
				.select('id', 'displayName', 'email')
				.first()

		return null
	}

	async log(params: AuditLogParams) {
		try {
			const contextStore = requestContextStorage.getStore()
			const effectiveActorId = params.actorId || contextStore?.userId
			const validActorId = isValidUuid(effectiveActorId) ? effectiveActorId : undefined

			const user = await this.findActor(validActorId, params.actorName)
			const actorDisplayName =
				(user && (user.displayName || user.email)) ||
				params.actorName ||
				(!validActorId ? effectiveActorId : undefined) ||
				'System'

			const ipAddress = params.ipAddress || contextStore?.ipAddress || undefined
			const userAgent = params.userAgent || contextStore?.userAgent || undefined
			const requestId = params.requestId || contextStore?.requestId || undefined

			await this.orm.db.orm.public.AuditLog.create({
				action: params.action,
				entity: params.entity,
				entityId: String(params.entityId),
				oldData: params.oldData ? asJson(JSON.parse(JSON.stringify(params.oldData))) : undefined,
				newData: params.newData ? asJson(JSON.parse(JSON.stringify(params.newData))) : undefined,
				actorId: user?.id ?? validActorId,
				actor: actorDisplayName,
				ipAddress,
				userAgent,
				requestId,
			})
		} catch (error) {
			this.logger.error('Failed to create audit log in DB', AuditLogService.name, error as Error)
		}
	}

	async create(params: AuditLogCreateParams) {
		return this.log({ ...params, actorName: params.actorName || params.actor })
	}

	async findAll(query: QueryAuditLogDto): Promise<ApiResponse<AuditLogEntry[]>> {
		const { page, limit, search, action, entity, from, to, sortBy, sortOrder } = query
		const skip = (page - 1) * limit
		const createdAt = createdAtRange(from, to)
		const keyword = search?.trim()

		const matchingUsers = keyword
			? await this.users
					.where(u =>
						or(
							u.displayName.ilike(containsPattern(keyword)),
							u.email.ilike(containsPattern(keyword)),
						),
					)
					.select('id', 'email')
					.limit(50)
					.all()
			: []

		const pattern = keyword ? containsPattern(keyword) : undefined

		const [logs, { total }] = await this.orm.db.transaction(async tx => {
			const matching = tx.orm.public.AuditLog.with(q => action && q.where({ action }))
				.with(q => entity && q.where(l => l.entity.ilike(containsPattern(entity))))
				.with(q => createdAt?.gte && q.where(l => l.createdAt.gte(createdAt.gte as Date)))
				.with(q => createdAt?.lte && q.where(l => l.createdAt.lte(createdAt.lte as Date)))
				.with(
					q =>
						pattern !== undefined &&
						q.where(l =>
							or(
								l.entity.ilike(pattern),
								l.entityId.ilike(pattern),
								l.actor.ilike(pattern),
								...(matchingUsers.length
									? [
											l.actorId.in(matchingUsers.map(u => u.id)),
											or(...matchingUsers.map(u => l.actor.ilike(escapeLike(u.email)))),
										]
									: []),
							),
						),
				)

			return [
				await matching
					.orderBy([
						l => (sortOrder === 'desc' ? l[sortBy].desc() : l[sortBy].asc()),
						l => l.id.asc(),
					])
					.offset(skip)
					.limit(limit)
					.all(),
				await matching.aggregate(a => ({ total: a.count() })),
			] as const
		})

		const actorIds = [...new Set(logs.flatMap(l => (l.actorId ? [l.actorId] : [])))]
		const actorEmails = [...new Set(logs.flatMap(l => (looksLikeEmail(l.actor) ? [l.actor] : [])))]

		const users =
			actorIds.length || actorEmails.length
				? await this.users
						.where(u => or(u.id.in(actorIds), u.email.in(actorEmails)))
						.select('id', 'displayName', 'email')
						.all()
				: []

		const byId = new Map(users.map(u => [u.id, u]))
		const byEmail = new Map(users.map(u => [u.email.toLowerCase(), u]))

		const entries: AuditLogEntry[] = logs.map(log => {
			const user =
				(log.actorId && byId.get(log.actorId)) ||
				(looksLikeEmail(log.actor) ? byEmail.get(log.actor.toLowerCase()) : undefined)

			return user
				? { ...log, actor: user.displayName || user.email, actorEmail: user.email }
				: { ...log, actorEmail: looksLikeEmail(log.actor) ? log.actor : null }
		})

		return successResponse(entries, 'Audit logs fetched successfully.', total)
	}
}
