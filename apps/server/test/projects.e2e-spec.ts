import { UserRole } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

describe('projects (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.prisma))

	const project = (slug: string, extra: Record<string, unknown> = {}) =>
		t.prisma.project.create({
			data: {
				slug,
				title: slug.toUpperCase(),
				subtitle: 'Sub',
				category: 'Product',
				descriptions: [],
				tags: [],
				technologies: [],
				...extra,
			},
		})

	const media = (fileName: string, extra: Record<string, unknown> = {}) =>
		t.prisma.media.create({
			data: {
				fileName,
				originalName: fileName,
				size: 1024,
				mimeType: 'image/png',
				extension: 'png',
				bucket: 'test-bucket',
				storageKey: `general/${fileName}`,
				url: `https://cdn.test/general/${fileName}`,
				type: 'IMAGE',
				...extra,
			},
		})

	it('shows only visible gallery items with live media, in order, and only public media fields', async () => {
		const thumbnail = await media('thumb.png')
		const first = await media('first.png')
		const second = await media('second.png')
		const hiddenItem = await media('hidden.png')
		const removed = await media('removed.png', { deletedAt: new Date() })

		const live = await project('live', {
			isPublished: true,
			thumbnailId: thumbnail.id,
			heroImageId: first.id,
		})

		await t.prisma.projectGallery.createMany({
			data: [
				{ projectId: live.id, mediaId: second.id, sortOrder: 2 },
				{ projectId: live.id, mediaId: first.id, sortOrder: 1 },
				{ projectId: live.id, mediaId: hiddenItem.id, sortOrder: 0, isVisible: false },
				{ projectId: live.id, mediaId: removed.id, sortOrder: 0 },
			],
		})

		const res = await t.http().get('/api/v1/projects/published/live').expect(200)
		const body = res.body.result

		expect(
			body.gallery.map((item: { media: { fileName: string } }) => item.media.fileName),
		).toEqual(['first.png', 'second.png'])
		expect(Object.keys(body.thumbnail).sort()).toEqual(
			['altText', 'fileName', 'height', 'id', 'url', 'width'].sort(),
		)
		expect(Object.keys(body.heroImage).sort()).toEqual(
			['altText', 'fileName', 'height', 'id', 'url', 'width'].sort(),
		)
		expect(Object.keys(body.gallery[0].media).sort()).toEqual(
			['altText', 'fileName', 'height', 'id', 'url', 'width'].sort(),
		)
	})

	it('lists published projects by sort order, then newest first, without gallery data', async () => {
		await project('older', { isPublished: true, sortOrder: 1, createdAt: new Date('2026-01-01') })
		await project('newer', { isPublished: true, sortOrder: 1, createdAt: new Date('2026-02-01') })
		await project('first', { isPublished: true, sortOrder: 0, createdAt: new Date('2025-01-01') })
		await project('draft', { isPublished: false })

		const res = await t.http().get('/api/v1/projects/published').expect(200)

		expect(res.body.result.map((item: { slug: string }) => item.slug)).toEqual([
			'first',
			'newer',
			'older',
		])
		expect(res.body.result[0]).not.toHaveProperty('gallery')
	})

	it('counts gallery items and returns a trimmed thumbnail in the admin list', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const thumbnail = await media('thumb.png')
		const shot = await media('shot.png')
		const other = await media('other.png')
		const withGallery = await project('with-gallery', { thumbnailId: thumbnail.id })
		const empty = await project('empty')

		await t.prisma.projectGallery.createMany({
			data: [
				{ projectId: withGallery.id, mediaId: shot.id },
				{ projectId: withGallery.id, mediaId: other.id },
			],
		})

		const res = await t.http().get('/api/v1/projects').set(auth).expect(200)
		const byId = new Map<string, Record<string, unknown>>(
			res.body.result.items.map((item: { id: string }) => [item.id, item]),
		)

		expect(byId.get(withGallery.id)?._count).toEqual({ gallery: 2 })
		expect(byId.get(empty.id)?._count).toEqual({ gallery: 0 })
		expect(Object.keys(byId.get(withGallery.id)?.thumbnail as object).sort()).toEqual(
			['altText', 'fileName', 'id', 'url'].sort(),
		)
		expect(byId.get(withGallery.id)).not.toHaveProperty('gallery')
	})

	it.each(['featured', 'isPublished'])('sorts the admin list by %s across pages', async column => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const rows = await Promise.all(
			[true, false, true, false, true].map((flag, index) =>
				project(`p-${index}`, { [column]: flag }),
			),
		)

		const idsWhere = (flag: boolean) =>
			rows
				.filter(row => (row as Record<string, unknown>)[column] === flag)
				.map(row => row.id)
				.sort()

		for (const [sortOrder, expected] of [
			['asc', [...idsWhere(false), ...idsWhere(true)]],
			['desc', [...idsWhere(true), ...idsWhere(false)]],
		] as const) {
			const pages = await Promise.all(
				[1, 2, 3].map(
					async page =>
						(
							await t
								.http()
								.get(
									`/api/v1/projects?sortBy=${column}&sortOrder=${sortOrder}&limit=2&page=${page}`,
								)
								.set(auth)
								.expect(200)
						).body.result,
				),
			)

			expect(pages.flatMap(page => page.items.map((item: { id: string }) => item.id))).toEqual(
				expected,
			)
			expect(pages.map(page => page.pagination.total)).toEqual([5, 5, 5])
		}
	})

	it('treats a percent sign in the search as a literal character', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await project('half', { title: '100% done' })
		await project('full', { title: '100 percent done' })

		const res = await t.http().get('/api/v1/projects?search=100%25').set(auth).expect(200)

		expect(res.body.result.items.map((item: { slug: string }) => item.slug)).toEqual(['half'])
	})

	it('keeps one gallery row per media when the same media is added twice', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const p = await project('dup')
		const m = await media('dup.png')

		await t
			.http()
			.post(`/api/v1/projects/${p.id}/gallery`)
			.set(auth)
			.send({ mediaId: m.id, title: 'One' })
			.expect(201)
		const again = await t
			.http()
			.post(`/api/v1/projects/${p.id}/gallery`)
			.set(auth)
			.send({ mediaId: m.id, title: 'Two' })
			.expect(201)

		expect(again.body.result.title).toBe('Two')
		expect(again.body.result.media.id).toBe(m.id)
		expect(await t.prisma.projectGallery.count({ where: { projectId: p.id } })).toBe(1)
	})
})
