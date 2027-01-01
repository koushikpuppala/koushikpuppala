import { OrmService } from 'database'
import { or } from '@repo/prisma'
import { asJson } from 'common/utils/json.util'
import { containsPattern } from 'common/utils/like.util'
import type { PaginatedList, ResumeDownload } from 'types/api'
import type {
	DeletedRecord,
	LatestResume,
	ResumeNaming,
	ResumeWithMedia,
	StorageService,
	WithDownloadFileName,
	WithMediaRelation,
} from 'types/server'
import { STORAGE_SERVICE } from 'common/storage/storage.token'
import { BaseService } from 'common/services/base-cms.service'
import { LoggerService } from 'common/logger/logger.service'
import { publishFields, publishUpdate } from 'common/utils/publish.util'
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { MediaService } from 'modules/media/media.service'
import { CreateResumeDto, QueryResumeDto, UpdateResumeDto } from './resume.dto'
import { resumeFileName } from './resume-file-name'
import { DOWNLOAD_LINK_SECONDS, RESUME_MAX_BYTES, RESUME_MIME_TYPE } from './resume.constants'

const ENTITY = 'Resume'

const NOT_FOUND = 'Resume record not found'

// The media column is required, so a missing relation would be a broken row; the client still types
// an included relation as nullable.
const withMedia = <T extends WithMediaRelation>(row: T) => {
	const { media } = row

	if (!media) throw new NotFoundException('The resume file is not available')

	return { ...row, media }
}

const withFileName = <T extends ResumeNaming>(resume: T): WithDownloadFileName<T> => ({
	...resume,
	downloadFileName: resumeFileName(resume.title, resume.versionName),
})

@Injectable()
export class ResumeService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
		private readonly media: MediaService,
		private readonly logger: LoggerService,
		@Inject(STORAGE_SERVICE) private readonly storage: StorageService,
	) {
		super()
	}

	private get resumes() {
		return this.orm.db.orm.public.Resume
	}

	private get live() {
		return this.resumes
			.where({ isPublished: true, deletedAt: null })
			.orderBy([r => r.sortOrder.asc(), r => r.createdAt.desc()])
	}

	async getLatest(): Promise<LatestResume> {
		const resume = await this.live
			.include('media', media => media.select('size', 'mimeType'))
			.first()

		if (!resume) throw new NotFoundException('No active resume published')

		return { ...withFileName(withMedia(resume)), hasFile: true }
	}

	async download(): Promise<ResumeDownload> {
		const found = await this.live.include('media').first()

		if (!found) throw new NotFoundException('No active resume available for download')

		const resume = withMedia(found)

		const fileName = resumeFileName(resume.title, resume.versionName)

		let url: string

		try {
			url = await this.storage.getSignedUrl(resume.media.storageKey, DOWNLOAD_LINK_SECONDS, {
				fileName,
				contentType: RESUME_MIME_TYPE,
			})
		} catch (error) {
			this.logger.error(
				'Resume file is missing from storage',
				ResumeService.name,
				error instanceof Error ? error : new Error(String(error)),
				{ resumeId: resume.id, storageKey: resume.media.storageKey },
			)

			throw new NotFoundException('The resume file is not available')
		}

		await this.resumes
			.where({ id: resume.id })
			.updateFirst((row, { fns }) => ({ downloads: fns.add(row.downloads, 1) }))

		return { url, fileName }
	}

	async adminFindAll(query: QueryResumeDto): Promise<PaginatedList<ResumeWithMedia>> {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { isPublished } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.resumes
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(r => or(r.title.ilike(search), r.versionName.ilike(search))),
			)
			.with(q => isPublished !== undefined && q.where({ isPublished }))

		const [items, { total }] = await Promise.all([
			matching
				.include('media')
				.orderBy([r => r.sortOrder.asc(), r => r.createdAt.desc()])
				.offset(skip)
				.limit(take)
				.all(),
			matching.aggregate(a => ({ total: a.count() })),
		])

		return {
			items: items.map(row => withFileName(withMedia(row))),
			pagination: this.getPaginationMeta(page, limit, total),
		}
	}

	async findOne(id: string): Promise<ResumeWithMedia> {
		const resume = await this.resumes.where({ id, deletedAt: null }).include('media').first()

		return withFileName(withMedia(this.ensureExists(resume, NOT_FOUND)))
	}

	async create(dto: CreateResumeDto, actor = 'admin'): Promise<ResumeWithMedia> {
		const media = await this.assertResumeMedia(dto.mediaId)

		const resume = await this.resumes.include('media').create({
			...dto,
			...this.jsonFields(dto),
			competencies: dto.competencies ?? [],
			fileSize: dto.fileSize ?? media.size,
			fileType: dto.fileType ?? media.mimeType,
			sortOrder: dto.sortOrder ?? 0,
			...publishFields(dto.isPublished ?? false),
		})

		return withFileName(withMedia(await this.audit.created(ENTITY, actor, resume)))
	}

	async update(id: string, dto: UpdateResumeDto, actor = 'admin'): Promise<ResumeWithMedia> {
		const existing = await this.findOne(id)

		if (dto.mediaId) await this.assertResumeMedia(dto.mediaId)

		const resume = await this.resumes
			.where({ id })
			.include('media')
			.updateFirst({
				...dto,
				...this.jsonFields(dto),
				...publishUpdate(dto.isPublished, existing.publishedAt),
			})

		const saved = await this.audit.updated(
			ENTITY,
			actor,
			existing,
			this.ensureExists(resume, NOT_FOUND),
		)

		if (dto.mediaId && dto.mediaId !== existing.mediaId)
			await this.removeReplacedMedia(existing.mediaId, actor)

		return withFileName(withMedia(saved))
	}

	async togglePublish(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.togglePublish(ENTITY, actor, existing, data => this.write(id, data))
	}

	async remove(id: string, actor = 'admin'): Promise<DeletedRecord> {
		const existing = await this.findOne(id)

		return this.audit.softDeleted(ENTITY, actor, existing, () =>
			this.write(id, { deletedAt: new Date() }),
		)
	}

	private async write(id: string, data: Parameters<typeof this.resumes.updateFirst>[0]) {
		return this.ensureExists(await this.resumes.where({ id }).updateFirst(data), NOT_FOUND)
	}

	private async assertResumeMedia(mediaId: string) {
		const media = await this.orm.db.orm.public.Media.whereUnique({ id: mediaId }).first()

		if (!media) throw new NotFoundException('Specified Media document does not exist')

		if (media.deletedAt) throw new BadRequestException('The selected file has been deleted.')

		if (media.mimeType !== RESUME_MIME_TYPE)
			throw new BadRequestException('The resume must be a PDF document.')

		if (media.size > RESUME_MAX_BYTES)
			throw new BadRequestException('The resume PDF must be 10 MB or smaller.')

		return media
	}

	private async removeReplacedMedia(mediaId: string, actor: string) {
		try {
			await this.media.remove(mediaId, actor)
		} catch (error) {
			this.logger.error(
				'Failed to remove the replaced resume file',
				ResumeService.name,
				error instanceof Error ? error : new Error(String(error)),
				{ mediaId },
			)
		}
	}

	private jsonFields(dto: UpdateResumeDto) {
		return {
			highlights: asJson(dto.highlights),
			stats: asJson(dto.stats),
		}
	}
}
