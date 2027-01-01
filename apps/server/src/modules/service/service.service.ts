import { or } from '@repo/prisma'
import { OrmService } from 'database'
import { Injectable } from '@nestjs/common'
import { BaseService } from 'common/services/base-cms.service'
import { pageByBoolean } from 'common/utils/boolean-page.util'
import { containsPattern } from 'common/utils/like.util'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { CreateServiceDto, QueryServiceDto, UpdateServiceDto } from './service.dto'

const ENTITY = 'Service'
const NOT_FOUND = 'Service not found'

@Injectable()
export class ServiceService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
	) {
		super()
	}

	private get services() {
		return this.orm.db.orm.public.Service
	}

	async getPublished() {
		return this.services
			.where({ isPublished: true, deletedAt: null })
			.include('image', image => image.select('id', 'url', 'fileName', 'altText'))
			.orderBy([s => s.sortOrder.asc(), s => s.createdAt.asc()])
			.all()
	}

	async adminFindAll(query: QueryServiceDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { isPublished, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.services
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(s => or(s.title.ilike(search), s.description.ilike(search))),
			)
			.with(q => isPublished !== undefined && q.where({ isPublished }))
			.include('image')

		if (sortBy !== 'isPublished') {
			const [items, { total }] = await Promise.all([
				matching
					.orderBy(
						sortBy
							? [s => (sortOrder === 'desc' ? s[sortBy].desc() : s[sortBy].asc()), s => s.id.asc()]
							: [s => s.sortOrder.asc(), s => s.createdAt.desc()],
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
					.orderBy([s => s.id.asc()])
					.offset(offset)
					.limit(size)
					.all(),
		})

		return { items, pagination: this.getPaginationMeta(page, limit, total) }
	}

	async findOne(id: string) {
		const service = await this.services.where({ id, deletedAt: null }).include('image').first()

		return this.ensureExists(service, NOT_FOUND)
	}

	async create(dto: CreateServiceDto, actor = 'admin') {
		const service = await this.services.include('image').create({
			...dto,
			features: dto.features ?? [],
			sortOrder: dto.sortOrder ?? 0,
			...publishFields(dto.isPublished ?? false),
		})

		return this.audit.created(ENTITY, actor, service)
	}

	async update(id: string, dto: UpdateServiceDto, actor = 'admin') {
		const existing = await this.findOne(id)

		const service = await this.services
			.where({ id })
			.include('image')
			.updateFirst({ ...dto, ...publishUpdate(dto.isPublished, existing.publishedAt) })

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(service, NOT_FOUND))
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

	private async write(id: string, data: Parameters<typeof this.services.updateFirst>[0]) {
		return this.ensureExists(await this.services.where({ id }).updateFirst(data), NOT_FOUND)
	}
}
