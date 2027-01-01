import { or } from '@repo/prisma'
import { OrmService } from 'database'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { toDate } from 'common/utils/date.util'
import { Injectable } from '@nestjs/common'
import { BaseService } from 'common/services/base-cms.service'
import { pageByBoolean } from 'common/utils/boolean-page.util'
import { containsPattern } from 'common/utils/like.util'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { CreateExperienceDto, QueryExperienceDto, UpdateExperienceDto } from './experience.dto'

const ENTITY = 'Experience'
const NOT_FOUND = 'Experience not found'

@Injectable()
export class ExperienceService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
	) {
		super()
	}

	private get records() {
		return this.orm.db.orm.public.Experience
	}

	async getPublished() {
		return this.records
			.where({ isPublished: true, deletedAt: null })
			.include('logo', logo => logo.select('id', 'url', 'fileName', 'altText'))
			.orderBy([r => r.sortOrder.asc(), r => r.startDate.desc()])
			.all()
	}

	async adminFindAll(query: QueryExperienceDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { isPublished, featured, employmentType, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.records
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(r =>
						or(r.title.ilike(search), r.organization.ilike(search), r.location.ilike(search)),
					),
			)
			.with(q => employmentType && q.where({ employmentType }))
			.with(q => featured !== undefined && q.where({ featured }))
			.with(q => isPublished !== undefined && q.where({ isPublished }))
			.include('logo')

		if (sortBy !== 'isPublished') {
			const [items, { total }] = await Promise.all([
				matching
					.orderBy(
						sortBy
							? [r => (sortOrder === 'desc' ? r[sortBy].desc() : r[sortBy].asc()), r => r.id.asc()]
							: [r => r.sortOrder.asc(), r => r.startDate.desc()],
					)
					.offset(skip)
					.limit(take)
					.all(),
				matching.aggregate(a => ({ total: a.count() })),
			])

			return { items, pagination: this.getPaginationMeta(page, limit, total) }
		}

		const { items, total } = await pageByBoolean({
			skip,
			take,
			descending: sortOrder === 'desc',
			count: async value =>
				(await matching.where({ isPublished: value }).aggregate(a => ({ count: a.count() })))
					?.count ?? 0,
			fetch: async (value, offset, size) =>
				await matching
					.where({ isPublished: value })
					.orderBy([r => r.id.asc()])
					.offset(offset)
					.limit(size)
					.all(),
		})

		return { items, pagination: this.getPaginationMeta(page, limit, total) }
	}

	async findOne(id: string) {
		const item = await this.records.where({ id, deletedAt: null }).include('logo').first()

		return this.ensureExists(item, NOT_FOUND)
	}

	async create(dto: CreateExperienceDto, actor = 'admin') {
		this.assertDateRange(dto.startDate, dto.endDate)

		const experience = await this.records.include('logo').create({
			...dto,
			featured: dto.featured ?? false,
			achievements: dto.achievements ?? [],
			technologies: dto.technologies ?? [],
			startDate: new Date(dto.startDate),
			endDate: toDate(dto.endDate),
			isCurrent: dto.isCurrent ?? false,
			sortOrder: dto.sortOrder ?? 0,
			...publishFields(dto.isPublished ?? false),
		})

		return this.audit.created(ENTITY, actor, experience)
	}

	async update(id: string, dto: UpdateExperienceDto, actor = 'admin') {
		const existing = await this.findOne(id)

		this.assertDateRange(
			dto.startDate ?? existing.startDate,
			dto.endDate !== undefined ? dto.endDate : existing.endDate,
		)

		const experience = await this.records
			.where({ id })
			.include('logo')
			.updateFirst({
				...dto,
				startDate: toDate(dto.startDate) ?? undefined,
				endDate: toDate(dto.endDate),

				...publishUpdate(dto.isPublished, existing.publishedAt),
			})

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(experience, NOT_FOUND))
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

	private async write(id: string, data: Parameters<typeof this.records.updateFirst>[0]) {
		return this.ensureExists(await this.records.where({ id }).updateFirst(data), NOT_FOUND)
	}
}
