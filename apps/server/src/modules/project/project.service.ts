import type { PublishedProjectQuery } from 'types/api'
import type { WithGalleryCount } from 'types/server'

import {
	AddGalleryMediaDto,
	CreateProjectDto,
	QueryProjectDto,
	UpdateGalleryMediaDto,
	UpdateProjectDto,
} from './project.dto'
import { OrmService } from 'database'
import { BaseService } from 'common/services/base-cms.service'
import { AuditAction, ProjectStatus, or } from '@repo/prisma'
import { asJson } from 'common/utils/json.util'
import { pageByBoolean } from 'common/utils/boolean-page.util'
import { containsPattern } from 'common/utils/like.util'
import { toDate } from 'common/utils/date.util'
import { AuditLogService } from 'modules/audit-log/audit-log.service'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'

const ENTITY = 'Project'
const GALLERY = 'ProjectGallery'

const PUBLIC_MEDIA = ['id', 'url', 'fileName', 'altText', 'width', 'height'] as const
const NOT_FOUND = 'Project not found'
const GALLERY_NOT_FOUND = 'Gallery media item not found'

@Injectable()
export class ProjectService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
		private readonly auditLog: AuditLogService,
	) {
		super()
	}

	private get projects() {
		return this.orm.db.orm.public.Project
	}

	private get gallery() {
		return this.orm.db.orm.public.ProjectGallery
	}

	async getPublished(query?: PublishedProjectQuery) {
		const category = query?.category
		const featured = query?.featured

		return this.projects
			.where({ isPublished: true, deletedAt: null })
			.with(q => category && q.where({ category }))
			.with(q => featured !== undefined && q.where({ featured }))
			.select(
				'id',
				'slug',
				'title',
				'subtitle',
				'category',
				'projectType',
				'featured',
				'status',
				'shortDescription',
				'tags',
				'technologies',
				'metrics',
				'liveUrl',
				'github',
				'sortOrder',
				'createdAt',
			)
			.include('thumbnail', media => media.select(...PUBLIC_MEDIA))
			.orderBy([p => p.sortOrder.asc(), p => p.createdAt.desc()])
			.all()
	}

	async getBySlug(slug: string) {
		const project = await this.projects
			.where({ slug, isPublished: true, deletedAt: null })
			.include('thumbnail', media => media.select(...PUBLIC_MEDIA))
			.include('heroImage', media => media.select(...PUBLIC_MEDIA))
			.include('gallery', items =>
				items
					.where({ isVisible: true })
					.where(item => item.media.some({ deletedAt: null }))
					.orderBy([item => item.sortOrder.asc(), item => item.createdAt.asc()])
					.include('media', media => media.select(...PUBLIC_MEDIA)),
			)
			.first()

		return this.ensureExists(project, `Project '${slug}' not found`)
	}

	async adminFindAll(query: QueryProjectDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { category, status, featured, isPublished, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.projects
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(p =>
						or(
							p.title.ilike(search),
							p.subtitle.ilike(search),
							p.slug.ilike(search),
							p.category.ilike(search),
						),
					),
			)
			.with(q => category && q.where({ category }))
			.with(q => status && q.where({ status }))
			.with(q => featured !== undefined && q.where({ featured }))
			.with(q => isPublished !== undefined && q.where({ isPublished }))

		const listed = (rows: typeof matching) =>
			rows
				.include('thumbnail', media => media.select('id', 'url', 'fileName', 'altText'))
				.include('gallery', items => items.count())

		const withGalleryCount = <Row extends WithGalleryCount>({ gallery, ...row }: Row) => ({
			...row,
			_count: { gallery },
		})

		const total = async () => (await matching.aggregate(a => ({ total: a.count() }))).total

		if (sortBy === 'featured' || sortBy === 'isPublished') {
			const { items, total: count } = await pageByBoolean({
				skip,
				take,
				descending: sortOrder === 'desc',
				count: async value =>
					(
						await (
							sortBy === 'featured'
								? matching.where({ featured: value })
								: matching.where({ isPublished: value })
						).aggregate(a => ({ count: a.count() }))
					).count,
				fetch: async (value, offset, size) =>
					await listed(
						sortBy === 'featured'
							? matching.where({ featured: value })
							: matching.where({ isPublished: value }),
					)
						.orderBy([p => p.id.asc()])
						.offset(offset)
						.limit(size)
						.all(),
			})

			return {
				items: items.map(withGalleryCount),
				pagination: this.getPaginationMeta(page, limit, count),
			}
		}

		const [items, count] = await Promise.all([
			listed(matching)
				.orderBy(
					sortBy
						? [p => (sortOrder === 'desc' ? p[sortBy].desc() : p[sortBy].asc()), p => p.id.asc()]
						: [p => p.sortOrder.asc(), p => p.createdAt.desc()],
				)
				.offset(skip)
				.limit(take)
				.all(),
			total(),
		])

		return {
			items: items.map(withGalleryCount),
			pagination: this.getPaginationMeta(page, limit, count),
		}
	}

	async findOne(id: string) {
		const project = await this.projects
			.where({ id, deletedAt: null })
			.include('thumbnail')
			.include('heroImage')
			.include('gallery', items =>
				items
					.orderBy([item => item.sortOrder.asc(), item => item.createdAt.asc()])
					.include('media'),
			)
			.first()

		return this.ensureExists(project, NOT_FOUND)
	}

	async create(dto: CreateProjectDto, actor = 'admin') {
		await this.assertSlugFree(dto.slug)

		const project = await this.projects
			.include('thumbnail')
			.include('heroImage')
			.create({
				...dto,
				featured: dto.featured ?? false,
				status: dto.status ?? ProjectStatus.COMPLETED,
				tags: dto.tags ?? [],
				technologies: dto.technologies ?? [],
				metrics: asJson(dto.metrics),
				startDate: toDate(dto.startDate),
				endDate: toDate(dto.endDate),
				sortOrder: dto.sortOrder ?? 0,
				...publishFields(dto.isPublished ?? false),
			})

		return this.audit.created(ENTITY, actor, project)
	}

	async update(id: string, dto: UpdateProjectDto, actor = 'admin') {
		const existing = await this.findOne(id)

		if (dto.slug && dto.slug !== existing.slug) await this.assertSlugFree(dto.slug)

		const project = await this.projects
			.where({ id })
			.include('thumbnail')
			.include('heroImage')
			.updateFirst({
				...dto,
				metrics: asJson(dto.metrics),
				startDate: toDate(dto.startDate),
				endDate: toDate(dto.endDate),
				...publishUpdate(dto.isPublished, existing.publishedAt),
			})

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(project, NOT_FOUND))
	}

	async togglePublish(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.togglePublish(ENTITY, actor, existing, data => this.write(id, data))
	}

	async remove(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.softDeleted(ENTITY, actor, existing, () =>
			this.write(id, { deletedAt: new Date(), slug: `${existing.slug}--deleted-${Date.now()}` }),
		)
	}

	async addGalleryMedia(projectId: string, dto: AddGalleryMediaDto, actor = 'admin') {
		await this.findOne(projectId)

		const fields = {
			title: dto.title,
			description: dto.description,
			caption: dto.caption,
			altText: dto.altText,
			isFeatured: dto.isFeatured ?? false,
			isVisible: dto.isVisible ?? true,
			sortOrder: dto.sortOrder ?? 0,
		}

		await this.gallery.upsert({
			create: { projectId, mediaId: dto.mediaId, ...fields },
			update: fields,
			conflictOn: ['projectId', 'mediaId'],
		})

		const galleryItem = this.ensureExists(
			await this.gallery.where({ projectId, mediaId: dto.mediaId }).include('media').first(),
			GALLERY_NOT_FOUND,
		)

		await this.auditLog.create({
			action: AuditAction.UPDATE,
			entity: GALLERY,
			entityId: `${projectId}:${dto.mediaId}`,
			actor,
			newData: galleryItem,
		})

		return galleryItem
	}

	async updateGalleryMedia(
		projectId: string,
		mediaId: string,
		dto: UpdateGalleryMediaDto,
		actor = 'admin',
	) {
		const existing = await this.findGalleryItem(projectId, mediaId)

		const updated = this.ensureExists(
			await this.gallery
				.where({ projectId, mediaId })
				.include('media')
				.updateFirst({ ...dto }),
			GALLERY_NOT_FOUND,
		)

		await this.auditLog.create({
			action: AuditAction.UPDATE,
			entity: GALLERY,
			entityId: `${projectId}:${mediaId}`,
			actor,
			oldData: existing,
			newData: updated,
		})

		return updated
	}

	async removeGalleryMedia(projectId: string, mediaId: string, actor = 'admin') {
		const existing = await this.findGalleryItem(projectId, mediaId)

		await this.gallery.where({ projectId, mediaId }).deleteFirst()

		await this.auditLog.create({
			action: AuditAction.DELETE,
			entity: GALLERY,
			entityId: `${projectId}:${mediaId}`,
			actor,
			oldData: existing,
		})

		return { projectId, mediaId, deleted: true }
	}

	private async assertSlugFree(slug: string): Promise<void> {
		const taken = await this.projects.where({ slug }).first()

		if (taken) throw new ConflictException(`Project with slug '${slug}' already exists`)
	}

	private async findGalleryItem(projectId: string, mediaId: string) {
		const item = await this.gallery.where({ projectId, mediaId }).first()

		if (!item) throw new NotFoundException(GALLERY_NOT_FOUND)

		return item
	}

	private async write(id: string, data: Parameters<typeof this.projects.updateFirst>[0]) {
		return this.ensureExists(await this.projects.where({ id }).updateFirst(data), NOT_FOUND)
	}
}
