import { OrmService } from 'database'
import { Injectable } from '@nestjs/common'
import { ContactNotifier } from './contact.notifier'
import { LoggerService } from 'common/logger/logger.service'
import { createdAtRange } from 'common/utils/date-range.util'
import { BaseService } from 'common/services/base-cms.service'
import { ContactPriority, ContactStatus, or } from '@repo/prisma'
import { containsPattern } from 'common/utils/like.util'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { CreateContactDto, QueryContactDto, UpdateContactDto } from './contact.dto'

const ENTITY = 'Contact'
const NOT_FOUND = 'Contact message not found'
const RECEIVED = 'Thank you for getting in touch! Your message has been received.'

@Injectable()
export class ContactService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
		private readonly logger: LoggerService,
		private readonly notifier: ContactNotifier,
	) {
		super()
	}

	private get contacts() {
		return this.orm.db.orm.public.Contact
	}

	async submit(dto: CreateContactDto, ipAddress?: string, userAgent?: string) {
		// Honeypot: bots that fill the hidden field get a normal success reply, so they cannot tell
		// they were dropped.
		if (dto.url?.trim()) {
			this.logger.warn('Discarded honeypot spam contact submission', ContactService.name, {
				ipAddress,
				email: dto.email,
			})

			return { id: 'filtered', message: RECEIVED }
		}

		const contact = await this.contacts.create({
			name: dto.name,
			email: dto.email,
			subject: dto.subject,
			message: dto.message,
			url: dto.url,
			source: dto.source ?? 'website',
			status: ContactStatus.UNREAD,
			priority: ContactPriority.NORMAL,
			ipAddress,
			userAgent,
		})

		await this.notifier.notify(contact)

		return { id: contact.id, message: RECEIVED }
	}

	async adminFindAll(query: QueryContactDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { status, priority, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined
		const createdAt = createdAtRange(query.from, query.to)

		const live = this.contacts.where({ deletedAt: null })

		const matching = live
			.with(
				q =>
					search !== undefined &&
					q.where(c =>
						or(
							c.name.ilike(search),
							c.email.ilike(search),
							c.subject.ilike(search),
							c.message.ilike(search),
						),
					),
			)
			.with(q => status && q.where({ status }))
			.with(q => priority && q.where({ priority }))
			.with(q => createdAt?.gte && q.where(c => c.createdAt.gte(createdAt.gte as Date)))
			.with(q => createdAt?.lte && q.where(c => c.createdAt.lte(createdAt.lte as Date)))

		const counted = async (rows: typeof live) =>
			(await rows.aggregate(a => ({ count: a.count() })))?.count ?? 0

		const [items, total, unreadCount, urgentCount, resolvedCount] = await Promise.all([
			matching
				.include('assignedTo', user => user.select('id', 'email', 'displayName'))
				.orderBy(
					sortBy
						? [c => (sortOrder === 'desc' ? c[sortBy].desc() : c[sortBy].asc()), c => c.id.asc()]
						: [c => c.createdAt.desc()],
				)
				.offset(skip)
				.limit(take)
				.all(),
			counted(matching),
			counted(live.where({ status: ContactStatus.UNREAD })),
			counted(live.where(c => c.priority.in([ContactPriority.HIGH, ContactPriority.URGENT]))),
			counted(live.where({ status: ContactStatus.RESOLVED })),
		])

		return {
			items,
			unreadCount,
			urgentCount,
			resolvedCount,
			pagination: this.getPaginationMeta(page, limit, total),
		}
	}

	async findOne(id: string) {
		const contact = await this.contacts.where({ id, deletedAt: null }).include('assignedTo').first()

		const found = this.ensureExists(contact, NOT_FOUND)

		if (found.status !== ContactStatus.UNREAD) return found

		const readAt = new Date()

		await this.contacts.where({ id }).updateFirst({ status: ContactStatus.READ, readAt })

		return { ...found, status: ContactStatus.READ, readAt }
	}

	async update(id: string, dto: UpdateContactDto, actor = 'admin') {
		const existing = await this.findOne(id)

		const resolvesNow =
			dto.status === ContactStatus.RESOLVED && existing.status !== ContactStatus.RESOLVED

		const contact = await this.contacts
			.where({ id })
			.include('assignedTo')
			.updateFirst({ ...dto, ...(resolvesNow && { resolvedAt: new Date() }) })

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(contact, NOT_FOUND))
	}

	async remove(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.softDeleted(ENTITY, actor, existing, async () =>
			this.ensureExists(
				await this.contacts.where({ id }).updateFirst({ deletedAt: new Date() }),
				NOT_FOUND,
			),
		)
	}
}
