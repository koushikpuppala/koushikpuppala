import type { SocialPlatform } from '@repo/prisma'

import { or } from '@repo/prisma'
import { OrmService } from 'database'
import { BaseService } from 'common/services/base-cms.service'
import { containsPattern } from 'common/utils/like.util'
import { ConflictException, Injectable } from '@nestjs/common'
import { CmsAuditService } from 'modules/audit-log/cms-audit.service'
import { CreateSocialDto, QuerySocialDto, UpdateSocialDto } from './social.dto'

const ENTITY = 'Social'
const NOT_FOUND = 'Social link not found'

@Injectable()
export class SocialService extends BaseService {
	constructor(
		private readonly orm: OrmService,
		private readonly audit: CmsAuditService,
	) {
		super()
	}

	private get socials() {
		return this.orm.db.orm.public.Social
	}

	async getVisible() {
		return this.socials
			.where({ isVisible: true, deletedAt: null })
			.orderBy([s => s.sortOrder.asc(), s => s.createdAt.asc()])
			.all()
	}

	async adminFindAll(query: QuerySocialDto) {
		const { page, limit, take, skip } = this.getPagination(query.page, query.limit)
		const { platform, featured, isVisible, sortBy, sortOrder } = query
		const search = query.search ? containsPattern(query.search) : undefined

		const matching = this.socials
			.where({ deletedAt: null })
			.with(
				q =>
					search !== undefined &&
					q.where(s => or(s.label.ilike(search), s.handle.ilike(search), s.url.ilike(search))),
			)
			.with(q => platform && q.where({ platform }))
			.with(q => featured !== undefined && q.where({ featured }))
			.with(q => isVisible !== undefined && q.where({ isVisible }))

		if (sortBy !== 'isVisible') {
			const [items, { total }] = await Promise.all([
				matching
					.orderBy(
						sortBy
							? [s => (sortOrder === 'desc' ? s[sortBy].desc() : s[sortBy].asc()), s => s.id.asc()]
							: [s => s.sortOrder.asc(), s => s.createdAt.asc()],
					)
					.offset(skip)
					.limit(take)
					.all(),
				matching.aggregate(a => ({ total: a.count() })),
			])

			return { items, pagination: this.getPaginationMeta(page, limit, total) }
		}

		// Boolean columns cannot be sorted by the Prisma 8 client. A page sorted by one is the rows of
		// one value followed by the rows of the other, each ordered by id, so it is cut from the two
		// groups.
		const values = sortOrder === 'desc' ? [true, false] : [false, true]
		const counts = await Promise.all(
			values.map(value =>
				matching.where({ isVisible: value }).aggregate(a => ({ count: a.count() })),
			),
		)
		let before = 0
		let taken = 0

		const windows = values.map((value, index) => {
			const count = counts[index]?.count ?? 0
			const start = Math.max(skip - before, 0)
			const size = Math.min(Math.max(count - start, 0), take - taken)

			before += count
			taken += size

			return { value, start, size }
		})

		const pages = await Promise.all(
			windows.map(({ value, start, size }) =>
				size > 0
					? matching
							.where({ isVisible: value })
							.orderBy([s => s.id.asc()])
							.offset(start)
							.limit(size)
							.all()
					: [],
			),
		)

		return { items: pages.flat(), pagination: this.getPaginationMeta(page, limit, before) }
	}

	async findOne(id: string) {
		const social = await this.socials.where({ id, deletedAt: null }).first()

		return this.ensureExists(social, NOT_FOUND)
	}

	async create(dto: CreateSocialDto, actor = 'admin') {
		await this.assertPlatformFree(dto.platform)

		const social = await this.orm.db.transaction(async tx => {
			await this.releaseDeletedPlatform(tx.orm.public.Social, dto.platform)

			return tx.orm.public.Social.create({
				...dto,
				featured: dto.featured ?? false,
				isVisible: dto.isVisible ?? true,
				sortOrder: dto.sortOrder ?? 0,
			})
		})

		return this.audit.created(ENTITY, actor, social)
	}

	async update(id: string, dto: UpdateSocialDto, actor = 'admin') {
		const existing = await this.findOne(id)
		const { platform } = dto

		if (platform && platform !== existing.platform) await this.assertPlatformFree(platform, id)

		const social =
			platform && platform !== existing.platform
				? await this.orm.db.transaction(async tx => {
						await this.releaseDeletedPlatform(tx.orm.public.Social, platform)

						return tx.orm.public.Social.where({ id }).updateFirst({ ...dto })
					})
				: await this.socials.where({ id }).updateFirst({ ...dto })

		return this.audit.updated(ENTITY, actor, existing, this.ensureExists(social, NOT_FOUND))
	}

	async remove(id: string, actor = 'admin') {
		const existing = await this.findOne(id)

		return this.audit.softDeleted(ENTITY, actor, existing, async () =>
			this.ensureExists(
				await this.socials.where({ id }).updateFirst({ deletedAt: new Date() }),
				NOT_FOUND,
			),
		)
	}

	// platform is unique across soft-deleted rows too, so the deleted holder is removed before the
	// platform is reused.
	private releaseDeletedPlatform(
		socials: OrmService['db']['orm']['public']['Social'],
		platform: SocialPlatform,
	) {
		return socials
			.where({ platform })
			.where(s => s.deletedAt.isNotNull())
			.deleteAll()
	}

	private async assertPlatformFree(platform: SocialPlatform, exceptId?: string): Promise<void> {
		const duplicate = await this.socials
			.where({ platform, deletedAt: null })
			.with(q => exceptId && q.where(s => s.id.neq(exceptId)))
			.first()

		if (duplicate)
			throw new ConflictException(`Social link for platform '${platform}' already exists`)
	}
}
