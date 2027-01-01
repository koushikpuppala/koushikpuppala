import {
	CompleteMediaUploadDto,
	QueryMediaDto,
	RequestPresignedUploadDto,
	UpdateMediaDto,
} from './media.dto'
import { extname } from 'node:path'
import { randomUUID } from 'node:crypto'
import { OrmService } from 'database'
import { AuditAction, or } from '@repo/prisma'
import { containsPattern } from 'common/utils/like.util'
import { Configuration } from 'config/configuration'
import type { StorageService } from 'types/server'
import { STORAGE_SERVICE } from 'common/storage/storage.token'
import { BaseService } from 'common/services/base-cms.service'
import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { ALLOWED_UPLOADS, MAX_UPLOAD_BYTES, STORAGE_KEY_PATTERN } from './media.constants'

const ENTITY = 'Media'

@Injectable()
export class MediaService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
		@Inject(STORAGE_SERVICE) private readonly storage: StorageService,
		private readonly config: Configuration,
	) {
		super()
	}

	private get files() {
		return this.orm.db.orm.public.Media
	}

	private assertAllowedUpload(originalName: string, mimeType: string, size: number) {
		const allowed = ALLOWED_UPLOADS[mimeType.toLowerCase()]

		if (!allowed) throw new BadRequestException(`File type '${mimeType}' is not allowed.`)

		const extension = extname(originalName).toLowerCase()

		// The extension must match the declared MIME type so a file cannot be uploaded under a harmless
		// type and served with a dangerous extension.
		if (!allowed.extensions.includes(extension))
			throw new BadRequestException(
				`File extension '${extension || '(none)'}' does not match type '${mimeType}'.`,
			)

		if (size > MAX_UPLOAD_BYTES)
			throw new BadRequestException('File exceeds the 50 MB upload limit.')

		return { extension, type: allowed.type }
	}

	async requestPresignedUpload(dto: RequestPresignedUploadDto) {
		const { extension } = this.assertAllowedUpload(dto.originalName, dto.mimeType, dto.size)

		// Dots are dropped so no '..' segment survives; empty segments are then filtered out.
		const folder =
			(dto.folder ?? 'general')
				.replace(/[^a-zA-Z0-9_\-/]/g, '')
				.split('/')
				.filter(Boolean)
				.join('/') || 'general'

		const fileId = randomUUID()

		const storageKey = `${folder}/${fileId}${extension}`

		let uploadUrl = ''

		try {
			uploadUrl = await this.storage.getPresignedUploadUrl(
				storageKey,
				dto.mimeType.toLowerCase(),
				dto.size,
				900,
			)
		} catch {
			throw new BadRequestException(
				'Failed to generate upload URL. Please verify cloud storage configuration.',
			)
		}

		const fileUrl = `${this.config.aws.cdnUrl}/${storageKey}`

		return { uploadUrl, storageKey, url: fileUrl }
	}

	async completeUpload(dto: CompleteMediaUploadDto, userId?: string, actor = 'admin') {
		// Only keys issued by requestPresignedUpload are accepted, so a client cannot register an
		// arbitrary bucket object.
		if (!STORAGE_KEY_PATTERN.test(dto.storageKey))
			throw new BadRequestException('Storage key was not issued by this service.')

		this.assertAllowedUpload(dto.storageKey, dto.mimeType, dto.size)

		// The request body is the browser's claim, so type and size are compared with the stored
		// object; the resume check relies on those values.
		if (this.config.aws.verifyUploads) {
			const stored = await this.storage.stat(dto.storageKey)

			if (!stored)
				throw new BadRequestException(
					'Uploaded file does not exist in storage or upload was incomplete.',
				)

			if (
				stored.contentType?.toLowerCase() !== dto.mimeType.toLowerCase() ||
				stored.size !== dto.size
			)
				throw new BadRequestException('Uploaded file does not match the declared type or size.')
		}

		const extension = extname(dto.originalName).toLowerCase().replace('.', '')

		const fileName = dto.storageKey.split('/').pop() ?? dto.originalName

		const fileUrl = `${this.config.aws.cdnUrl}/${dto.storageKey}`

		const media = await this.files.create({
			type: dto.type,
			fileName,
			originalName: dto.originalName,
			size: dto.size,
			mimeType: dto.mimeType,
			extension,
			bucket: this.config.aws.s3Bucket,
			folder: dto.folder ?? null,
			storageKey: dto.storageKey,
			url: fileUrl,
			width: dto.width,
			height: dto.height,
			altText: dto.altText,
			caption: dto.caption,
			uploadedById: userId,
		})

		return this.audit.created(ENTITY, actor, media, AuditAction.UPLOAD)
	}

	async adminFindAll(query: QueryMediaDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { type, folder, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.files
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(m =>
						or(
							m.originalName.ilike(search),
							m.fileName.ilike(search),
							m.altText.ilike(search),
							m.caption.ilike(search),
						),
					),
			)
			.with(q => type && q.where({ type }))
			.with(q => folder && q.where({ folder }))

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

	async findOne(id: string) {
		const media = await this.files.where({ id, deletedAt: null }).first()

		return this.ensureExists(media, 'Media file not found')
	}

	async update(id: string, dto: UpdateMediaDto, actor = 'admin') {
		const existing = await this.findOne(id)

		const media = await this.files
			.where({ id })
			.updateFirst({ originalName: dto.originalName, altText: dto.altText, caption: dto.caption })

		return this.audit.updated(
			ENTITY,
			actor,
			existing,
			this.ensureExists(media, 'Media file not found'),
		)
	}

	private async findUsages(id: string): Promise<string[]> {
		const media = await this.files
			.whereUnique({ id })
			.include('resume', resume => resume.select('deletedAt'))
			.include('homes', homes => homes.where({ deletedAt: null }).count())
			.include('about', about => about.where({ deletedAt: null }).count())
			.include('skills', skills => skills.where({ deletedAt: null }).count())
			.include('services', services => services.where({ deletedAt: null }).count())
			.include('education', education => education.where({ deletedAt: null }).count())
			.include('experiences', experiences => experiences.where({ deletedAt: null }).count())
			.include('projectsHero', projects => projects.where({ deletedAt: null }).count())
			.include('projectsThumbnail', projects => projects.where({ deletedAt: null }).count())
			.include('projectGalleries', galleries =>
				galleries.where(gallery => gallery.project.some({ deletedAt: null })).count(),
			)
			.first()

		if (!media) return []

		const counts = {
			homes: media.homes,
			about: media.about,
			skills: media.skills,
			services: media.services,
			education: media.education,
			experiences: media.experiences,
			projectsHero: media.projectsHero,
			projectsThumbnail: media.projectsThumbnail,
			projectGalleries: media.projectGalleries,
		}

		const usages = Object.entries(counts)
			.filter(([, count]) => count > 0)
			.map(([relation, count]) => `${relation} (${count})`)

		if (media.resume && !media.resume.deletedAt) usages.push('resume (1)')

		return usages
	}

	async remove(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		const usages = await this.findUsages(id)

		if (usages.length > 0)
			throw new ConflictException(
				`Media file is still in use by: ${usages.join(', ')}. Remove those references first.`,
			)

		return this.audit.softDeleted(ENTITY, actor, existing, async () => {
			this.ensureExists(
				await this.files.where({ id }).updateFirst({ deletedAt: new Date() }),
				'Media file not found',
			)
			await this.storage.delete(existing.storageKey).catch(() => undefined)
		})
	}
}
