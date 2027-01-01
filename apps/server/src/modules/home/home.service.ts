import { or } from '@repo/prisma'
import { OrmService } from 'database'
import { asJson } from 'common/utils/json.util'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { Injectable } from '@nestjs/common'
import { BaseService } from 'common/services/base-cms.service'
import { containsPattern } from 'common/utils/like.util'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { CreateHomeDto, QueryHomeDto, UpdateHomeDto } from './home.dto'

const ENTITY = 'Home'
const NOT_FOUND = 'Home record not found'

@Injectable()
export class HomeService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
	) {
		super()
	}

	private get homes() {
		return this.orm.db.orm.public.Home
	}

	async getPublished() {
		return this.homes
			.where({ isPublished: true, deletedAt: null })
			.include('profileImage', image =>
				image.select('id', 'url', 'fileName', 'mimeType', 'altText', 'width', 'height'),
			)
			.orderBy([h => h.sortOrder.asc(), h => h.updatedAt.desc()])
			.first()
	}

	async adminFindAll(query: QueryHomeDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { isPublished } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.homes
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined && q.where(h => or(h.title.ilike(search), h.content.ilike(search))),
			)
			.with(q => isPublished !== undefined && q.where({ isPublished }))

		const [items, { total }] = await Promise.all([
			matching
				.include('profileImage', image => image.select('id', 'url', 'fileName', 'altText'))
				.orderBy([h => h.sortOrder.asc(), h => h.createdAt.desc()])
				.offset(skip)
				.limit(take)
				.all(),
			matching.aggregate(a => ({ total: a.count() })),
		])

		return { items, pagination: this.getPaginationMeta(page, limit, total) }
	}

	async findOne(id: string) {
		const home = await this.homes.where({ id, deletedAt: null }).include('profileImage').first()

		return this.ensureExists(home, NOT_FOUND)
	}

	async create(dto: CreateHomeDto, actor = 'admin') {
		const home = await this.homes.include('profileImage').create({
			...dto,
			separator: dto.separator ?? '|',
			ctaLabel: dto.ctaLabel ?? 'View Projects',
			ctaUrl: dto.ctaUrl ?? '/projects',
			stats: asJson(dto.stats),
			featuredSkills: dto.featuredSkills ?? [],
			sortOrder: dto.sortOrder ?? 0,
			...publishFields(dto.isPublished ?? false),
		})

		return this.audit.created(ENTITY, actor, home)
	}

	async update(id: string, dto: UpdateHomeDto, actor = 'admin') {
		const existing = await this.findOne(id)

		const home = await this.homes
			.where({ id })
			.include('profileImage')
			.updateFirst({
				...dto,
				stats: asJson(dto.stats),
				...publishUpdate(dto.isPublished, existing.publishedAt),
			})

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(home, NOT_FOUND))
	}

	async togglePublish(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.togglePublish(ENTITY, actor, existing, data => this.write(id, data))
	}

	async remove(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.softDeleted(ENTITY, actor, existing, () =>
			this.write(id, { deletedAt: new Date() }),
		)
	}

	private async write(id: string, data: Parameters<typeof this.homes.updateFirst>[0]) {
		return this.ensureExists(await this.homes.where({ id }).updateFirst(data), NOT_FOUND)
	}
}
