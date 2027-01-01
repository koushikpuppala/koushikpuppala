import { OrmService } from 'database'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { Injectable } from '@nestjs/common'
import { or } from '@repo/prisma'
import { asJson } from 'common/utils/json.util'
import { containsPattern } from 'common/utils/like.util'
import { BaseService } from 'common/services/base-cms.service'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { CreateAboutDto, QueryAboutDto, UpdateAboutDto } from './about.dto'

const ENTITY = 'About'
const NOT_FOUND = 'About record not found'

@Injectable()
export class AboutService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
	) {
		super()
	}

	private get abouts() {
		return this.orm.db.orm.public.About
	}

	async getPublished() {
		return this.abouts
			.where({ isPublished: true, deletedAt: null })
			.include('profileImage', image =>
				image.select('id', 'url', 'fileName', 'altText', 'width', 'height'),
			)
			.orderBy([a => a.sortOrder.asc(), a => a.updatedAt.desc()])
			.first()
	}

	async adminFindAll(query: QueryAboutDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { isPublished } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.abouts
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined && q.where(a => or(a.title.ilike(search), a.content.ilike(search))),
			)
			.with(q => isPublished !== undefined && q.where({ isPublished }))

		const [items, { total }] = await Promise.all([
			matching
				.include('profileImage')
				.orderBy([a => a.sortOrder.asc(), a => a.createdAt.desc()])
				.offset(skip)
				.limit(take)
				.all(),
			matching.aggregate(a => ({ total: a.count() })),
		])

		return { items, pagination: this.getPaginationMeta(page, limit, total) }
	}

	async findOne(id: string) {
		const about = await this.abouts.where({ id, deletedAt: null }).include('profileImage').first()

		return this.ensureExists(about, NOT_FOUND)
	}

	async create(dto: CreateAboutDto, actor = 'admin') {
		const { id } = await this.abouts.create({
			...dto,
			...this.jsonFields(dto),
			highlights: dto.highlights ?? [],
			skills: dto.skills ?? [],
			sortOrder: dto.sortOrder ?? 0,
			...publishFields(dto.isPublished ?? false),
		})
		const about = await this.findOne(id)

		return this.audit.created(ENTITY, actor, about)
	}

	async update(id: string, dto: UpdateAboutDto, actor = 'admin') {
		const existing = await this.findOne(id)

		const about = await this.abouts
			.where({ id })
			.include('profileImage')
			.updateFirst({
				...dto,
				...this.jsonFields(dto),
				...publishUpdate(dto.isPublished, existing.publishedAt),
			})

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(about, NOT_FOUND))
	}

	async togglePublish(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.togglePublish(ENTITY, actor, existing, data => this.writeExisting(id, data))
	}

	async remove(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.softDeleted(ENTITY, actor, existing, () =>
			this.writeExisting(id, { deletedAt: new Date() }),
		)
	}

	private jsonFields(dto: UpdateAboutDto) {
		return {
			stats: asJson(dto.stats),
			values: asJson(dto.values),
			pillars: asJson(dto.pillars),
		}
	}

	private async writeExisting(id: string, data: Parameters<typeof this.abouts.updateFirst>[0]) {
		return this.ensureExists(await this.abouts.where({ id }).updateFirst(data), NOT_FOUND)
	}
}
