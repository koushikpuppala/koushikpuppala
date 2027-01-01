import { OrmService } from 'database'
import { or } from '@repo/prisma'
import { asJson } from 'common/utils/json.util'
import { pageByBoolean } from 'common/utils/boolean-page.util'
import { containsPattern } from 'common/utils/like.util'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { BaseService } from 'common/services/base-cms.service'
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { CacheService } from 'redis/cache.service'
import { Configuration } from 'config/configuration'
import { CreateMetadataDto, QueryMetadataDto, UpdateMetadataDto } from './metadata.dto'

const ENTITY = 'Metadata'
const NOT_FOUND = 'Metadata record not found'

@Injectable()
export class MetadataService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
		private readonly cache: CacheService,
		private readonly config: Configuration,
	) {
		super()
	}

	private get records() {
		return this.orm.db.orm.public.Metadata
	}

	normalizePath(pathname?: string): string {
		if (!pathname) return '/'

		let p = pathname.trim()

		if (!p.startsWith('/')) p = `/${p}`

		if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1)

		return p
	}

	async getPublishedByPath(pathname: string) {
		const normalized = this.normalizePath(pathname)
		const published = await this.getAllPublished()

		const candidates = [
			[normalized],
			[normalized === '/' ? 'home' : normalized.slice(1)],
			normalized.startsWith('/projects/')
				? ['/projects/[slug]', '/projects/:slug', 'projects/[slug]']
				: [],
			['/', 'home', 'global-seo', 'root', 'default'],
		]

		const meta = candidates
			.map(keys => published.find(record => keys.includes(record.key)))
			.find(Boolean)

		return this.ensureExists(meta ?? null, `Metadata for path '${pathname}' not found`)
	}

	async getAllPublished() {
		return this.cache.remember('metadata:all-published', 3600, async () => {
			return this.records
				.where({ isPublished: true, deletedAt: null })
				.orderBy(m => m.createdAt.asc())
				.all()
		})
	}

	async adminFindAll(query: QueryMetadataDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { key, type, isPublished, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.records
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(m => or(m.key.ilike(search), m.title.ilike(search), m.description.ilike(search))),
			)
			.with(q => key && q.where(m => m.key.in(key)))
			.with(q => type && q.where({ type }))
			.with(q => isPublished !== undefined && q.where({ isPublished }))

		if (sortBy !== 'isPublished') {
			const [items, { total }] = await Promise.all([
				matching
					.orderBy(
						sortBy
							? [m => (sortOrder === 'desc' ? m[sortBy].desc() : m[sortBy].asc()), m => m.id.asc()]
							: [m => m.createdAt.desc()],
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
					.orderBy([m => m.id.asc()])
					.offset(offset)
					.limit(size)
					.all(),
		})

		return { items, pagination: this.getPaginationMeta(page, limit, total) }
	}

	async findOne(id: string) {
		const meta = await this.records.where({ id, deletedAt: null }).first()

		return this.ensureExists(meta, NOT_FOUND)
	}

	async create(dto: CreateMetadataDto, actor = 'admin') {
		this.assertCdnImage(dto.ogImage)
		await this.assertKeyFree(dto.key)

		const metadata = await this.records.create({
			...dto,
			value: asJson(dto.value),
			robots: dto.robots ?? 'index,follow',
			keywords: dto.keywords ?? [],
			...publishFields(dto.isPublished ?? false),
		})

		return this.invalidate(await this.audit.created(ENTITY, actor, metadata))
	}

	async update(id: string, dto: UpdateMetadataDto, actor = 'admin') {
		this.assertCdnImage(dto.ogImage)

		const existing = await this.findOne(id)

		if (dto.key && dto.key !== existing.key) await this.assertKeyFree(dto.key, id)

		const metadata = await this.records.where({ id }).updateFirst({
			...dto,
			value: asJson(dto.value),
			...publishUpdate(dto.isPublished, existing.publishedAt),
		})

		return this.invalidate(
			await this.audit.updated(ENTITY, actor, existing, this.ensureExists(metadata, NOT_FOUND)),
		)
	}

	async togglePublish(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.invalidate(
			await this.audit.togglePublish(ENTITY, actor, existing, data => this.write(id, data)),
		)
	}

	async remove(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.invalidate(
			await this.audit.softDeleted(ENTITY, actor, existing, () =>
				this.write(id, { deletedAt: new Date() }),
			),
		)
	}

	private async write(id: string, data: Parameters<typeof this.records.updateFirst>[0]) {
		return this.ensureExists(await this.records.where({ id }).updateFirst(data), NOT_FOUND)
	}

	private assertCdnImage(url?: string | null): void {
		// The trailing slash stops look-alike hosts such as cdn.example.com.evil.net from passing the
		// prefix check.
		if (url && !url.startsWith(`${this.config.aws.cdnUrl}/`))
			throw new BadRequestException('ogImage must be an uploaded media URL served from the CDN')
	}

	private async assertKeyFree(key: string, exceptId?: string): Promise<void> {
		const duplicate = await this.records.where({ key }).first()

		if (duplicate && duplicate.id !== exceptId)
			throw new ConflictException(`Metadata key '${key}' already exists`)
	}

	private async invalidate<T>(result: T): Promise<T> {
		await this.cache.forgetByPattern('metadata:*')

		return result
	}
}
