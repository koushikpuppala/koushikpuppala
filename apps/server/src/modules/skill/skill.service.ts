import { or } from '@repo/prisma'
import { OrmService } from 'database'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { Injectable } from '@nestjs/common'
import { BaseService } from 'common/services/base-cms.service'
import { pageByBoolean } from 'common/utils/boolean-page.util'
import { containsPattern } from 'common/utils/like.util'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { CreateSkillDto, QuerySkillDto, UpdateSkillDto } from './skill.dto'

const ENTITY = 'Skill'
const NOT_FOUND = 'Skill not found'

@Injectable()
export class SkillService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
	) {
		super()
	}

	private get skills() {
		return this.orm.db.orm.public.Skill
	}

	async getPublished(category?: string) {
		return this.skills
			.where({ isPublished: true, deletedAt: null })
			.with(q => category && q.where({ category }))
			.include('media', media => media.select('id', 'url', 'fileName', 'altText'))
			.orderBy([s => s.sortOrder.asc(), s => s.name.asc()])
			.all()
	}

	async adminFindAll(query: QuerySkillDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { category, featured, isPublished, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.skills
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(s =>
						or(s.name.ilike(search), s.category.ilike(search), s.description.ilike(search)),
					),
			)
			.with(q => category && q.where({ category }))
			.with(q => featured !== undefined && q.where({ featured }))
			.with(q => isPublished !== undefined && q.where({ isPublished }))
			.include('media')

		if (sortBy !== 'featured' && sortBy !== 'isPublished') {
			const [items, { total }] = await Promise.all([
				matching
					.orderBy(
						sortBy
							? [s => (sortOrder === 'desc' ? s[sortBy].desc() : s[sortBy].asc()), s => s.id.asc()]
							: [s => s.category.asc(), s => s.sortOrder.asc()],
					)
					.offset(skip)
					.limit(take)
					.all(),
				matching.aggregate(a => ({ total: a.count() })),
			])

			return { items, pagination: this.getPaginationMeta(page, limit, total) }
		}

		const withValue = (value: boolean) =>
			sortBy === 'featured'
				? matching.where({ featured: value })
				: matching.where({ isPublished: value })

		const { items, total } = await pageByBoolean({
			skip,
			take,
			descending: sortOrder === 'desc',
			count: async value =>
				(await withValue(value).aggregate(a => ({ count: a.count() })))?.count ?? 0,
			fetch: async (value, offset, size) =>
				await withValue(value)
					.orderBy([s => s.id.asc()])
					.offset(offset)
					.limit(size)
					.all(),
		})

		return { items, pagination: this.getPaginationMeta(page, limit, total) }
	}

	async findOne(id: string) {
		const skill = await this.skills.where({ id, deletedAt: null }).include('media').first()

		return this.ensureExists(skill, NOT_FOUND)
	}

	async create(dto: CreateSkillDto, actor = 'admin') {
		const skill = await this.skills.include('media').create({
			...dto,
			featured: dto.featured ?? false,
			sortOrder: dto.sortOrder ?? 0,
			...publishFields(dto.isPublished ?? true),
		})

		return this.audit.created(ENTITY, actor, skill)
	}

	async update(id: string, dto: UpdateSkillDto, actor = 'admin') {
		const existing = await this.findOne(id)

		const skill = await this.skills
			.where({ id })
			.include('media')
			.updateFirst({ ...dto, ...publishUpdate(dto.isPublished, existing.publishedAt) })

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(skill, NOT_FOUND))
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

	private async write(id: string, data: Parameters<typeof this.skills.updateFirst>[0]) {
		return this.ensureExists(await this.skills.where({ id }).updateFirst(data), NOT_FOUND)
	}
}
