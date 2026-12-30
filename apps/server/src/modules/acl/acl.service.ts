import type { AclRule, Prisma } from '@repo/prisma'
import type {
	AclCompiledRule,
	AclDecision,
	AclRequest,
	AclRuleChange,
	AclRuleDraft,
	AclStoredRule,
} from 'types/server'

import { Configuration } from 'config/configuration'
import { DatabaseService } from 'database/database.service'
import { LoggerService } from 'common/logger/logger.service'
import { BaseService } from 'common/services/base-cms.service'
import { compileRule, decide, ruleError } from './acl.engine'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { ConflictException, BadRequestException, Injectable } from '@nestjs/common'
import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common'
import { CreateAclRuleDto, QueryAclRuleDto, UpdateAclRuleDto } from './acl.dto'

const ENTITY = 'AclRule'

const PENDING_ID = 'pending'

const inputOf = (rule: AclRule): AclStoredRule => ({
	id: rule.id,
	type: rule.type,
	value: rule.value,
	action: rule.action,
	pathPattern: rule.pathPattern,
	priority: rule.priority,
	exceptIps: rule.exceptIps,
})

@Injectable()
export class AclService extends BaseService implements OnModuleInit, OnModuleDestroy {
	private rules: AclCompiledRule[] = []
	private timer?: NodeJS.Timeout

	constructor(
		private readonly prisma: DatabaseService,
		private readonly audit: CmsAuditService,
		private readonly logger: LoggerService,
		private readonly config: Configuration,
	) {
		super()
	}

	async onModuleInit(): Promise<void> {
		await this.reload()

		// A second server slot only learns of a change made on the first through the database, so every
		// instance reloads on a timer as well as after its own writes.
		this.timer = setInterval(() => void this.reload(), this.config.aclRefreshSeconds * 1000)
		this.timer.unref()
	}

	onModuleDestroy(): void {
		clearInterval(this.timer)
	}

	decide(request: AclRequest): AclDecision {
		return decide(this.rules, request)
	}

	// A failed load keeps the rules already in memory and never throws: the next reload retries, and an
	// unreachable database already answers 503 on its own.
	async reload(): Promise<void> {
		try {
			const stored = await this.prisma.aclRule.findMany({ where: { enabled: true } })

			this.rules = stored.map(rule => compileRule(inputOf(rule)))
		} catch (error) {
			this.logger.error('Could not load ACL rules', AclService.name, error as Error)
		}
	}

	async findAll(query: QueryAclRuleDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)

		const where: Prisma.AclRuleWhereInput = {}

		if (query.search)
			where.OR = [
				{ value: { contains: query.search, mode: 'insensitive' } },
				{ note: { contains: query.search, mode: 'insensitive' } },
				{ pathPattern: { contains: query.search, mode: 'insensitive' } },
			]

		if (query.type) where.type = query.type

		if (query.action) where.action = query.action

		if (query.enabled !== undefined) where.enabled = query.enabled

		const [items, total] = await Promise.all([
			this.prisma.aclRule.findMany({
				where,
				skip,
				take,
				orderBy: this.getOrderBy(query.sortBy, query.sortOrder, [
					{ priority: 'desc' },
					{ createdAt: 'desc' },
				]),
			}),
			this.prisma.aclRule.count({ where }),
		])

		return { items, pagination: this.getPaginationMeta(page, limit, total) }
	}

	async findOne(id: string) {
		const rule = await this.prisma.aclRule.findUnique({ where: { id } })

		return this.ensureExists(rule, 'ACL rule not found')
	}

	async create(dto: CreateAclRuleDto, actor: string, caller: AclRequest) {
		const data = this.merge(null, dto)

		await this.assertAllowed(data, caller, { next: { ...data, id: PENDING_ID } })

		const rule = await this.prisma.aclRule.create({ data })

		await this.reload()

		return this.audit.created(ENTITY, actor, rule)
	}

	async update(id: string, dto: UpdateAclRuleDto, actor: string, caller: AclRequest) {
		const existing = await this.findOne(id)
		const data = this.merge(existing, dto)

		await this.assertAllowed(data, caller, { id, next: { ...data, id } })

		const rule = await this.prisma.aclRule.update({ where: { id }, data })

		await this.reload()

		return this.audit.updated(ENTITY, actor, existing, rule)
	}

	async remove(id: string, actor: string, caller: AclRequest) {
		const existing = await this.findOne(id)

		await this.assertAllowed(null, caller, { id, next: null })

		// `softDeleted` writes through the callback and records the audit entry, which suits a hard delete
		// too: the entry keeps the removed rule in `oldData`.
		return this.audit.softDeleted(ENTITY, actor, existing, async () => {
			await this.prisma.aclRule.delete({ where: { id } })

			await this.reload()
		})
	}

	private merge(existing: AclRule | null, dto: UpdateAclRuleDto) {
		const text = (value: string | null | undefined, kept: string | null): string | null =>
			value === undefined ? kept : value?.trim() || null

		return {
			type: dto.type ?? existing?.type ?? 'IP',
			value: dto.value?.trim() ?? existing?.value ?? '',
			action: dto.action ?? existing?.action ?? 'BLOCK',
			pathPattern: text(dto.pathPattern, existing?.pathPattern ?? null),
			priority: dto.priority ?? existing?.priority ?? 0,
			exceptIps: dto.exceptIps?.map(ip => ip.trim()) ?? existing?.exceptIps ?? [],
			enabled: dto.enabled ?? existing?.enabled ?? true,
			note: text(dto.note, existing?.note ?? null),
		} satisfies Prisma.AclRuleUncheckedCreateInput
	}

	/** Refuses an invalid rule, and a change after which the admin making it would be blocked. */
	private async assertAllowed(
		data: AclRuleDraft | null,
		caller: AclRequest,
		change: AclRuleChange,
	): Promise<void> {
		if (data) {
			const error = ruleError(data)

			if (error) throw new BadRequestException(error)
		}

		const current = await this.prisma.aclRule.findMany({ where: { enabled: true } })
		const others = current.filter(rule => rule.id !== change.id).map(inputOf)
		const proposed = change.next?.enabled ? [...others, change.next] : others

		const before = decide(
			current.map(rule => compileRule(inputOf(rule))),
			caller,
		)
		const after = decide(proposed.map(compileRule), caller)

		if (before === 'allow' && after === 'block')
			throw new ConflictException('This change would block your own address, so it was not saved.')
	}
}
