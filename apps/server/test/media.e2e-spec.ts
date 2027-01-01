import { MediaType, UserRole } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

describe('media (e2e)', () => {
	let t: TestApp
	let auth: Record<string, string>

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(async () => {
		await resetState(t.prisma)
		t.s3.delete.mockClear()
		t.s3.getPresignedUploadUrl.mockClear()
		auth = (await createUser(t.prisma, UserRole.EDITOR)).auth
	})

	const upload = async (name = 'hero.png', mimeType = 'image/png', size = 2048) => {
		const presign = await t
			.http()
			.post('/api/v1/media/presigned-url')
			.set(auth)
			.send({ originalName: name, mimeType, size, type: MediaType.IMAGE })
			.expect(201)

		const done = await t
			.http()
			.post('/api/v1/media/complete')
			.set(auth)
			.send({
				storageKey: presign.body.result.storageKey,
				originalName: name,
				mimeType,
				size,
				type: MediaType.IMAGE,
			})
			.expect(201)

		return done.body.result as { id: string; storageKey: string; url: string }
	}

	it('signs the exact type and size into the upload URL', async () => {
		const media = await upload('hero.png', 'image/png', 4096)

		expect(t.s3.getPresignedUploadUrl).toHaveBeenCalledWith(
			media.storageKey,
			'image/png',
			4096,
			900,
		)
		expect(media.url).toMatch(/^https:\/\/[^/]+\/general\//)
		expect(media.url).not.toContain('https://https://')
	})

	it.each([
		['logo.svg', 'image/svg+xml'],
		['page.html', 'text/html'],
		['evil.html', 'image/png'],
	])('rejects %s as %s', async (originalName, mimeType) => {
		await t
			.http()
			.post('/api/v1/media/presigned-url')
			.set(auth)
			.send({ originalName, mimeType, size: 10, type: MediaType.IMAGE })
			.expect(400)
	})

	it('cleans the folder name into a safe S3 prefix', async () => {
		const presign = await t
			.http()
			.post('/api/v1/media/presigned-url')
			.set(auth)
			.send({
				originalName: 'hero.png',
				mimeType: 'image/png',
				size: 2048,
				type: MediaType.IMAGE,
				folder: `${'/'.repeat(5000)}projects//../covers///`,
			})
			.expect(201)

		expect(presign.body.result.storageKey).toMatch(/^projects\/covers\/[0-9a-f-]{36}\.png$/)
	})

	it('refuses to register a storage key it did not issue', async () => {
		await t
			.http()
			.post('/api/v1/media/complete')
			.set(auth)
			.send({
				storageKey: 'other/../../secret.png',
				originalName: 'a.png',
				mimeType: 'image/png',
				size: 1,
				type: MediaType.IMAGE,
			})
			.expect(400)
	})

	it('blocks deleting media that a project uses, then allows it once unused', async () => {
		const media = await upload()
		const created = await t
			.http()
			.post('/api/v1/projects')
			.set(auth)
			.send({
				slug: 'with-image',
				title: 'T',
				subtitle: 'S',
				category: 'C',
				descriptions: ['D'],
				thumbnailId: media.id,
			})
			.expect(201)

		const blocked = await t.http().delete(`/api/v1/media/${media.id}`).set(auth).expect(409)
		expect(blocked.body.message).toContain('projectsThumbnail')
		expect(t.s3.delete).not.toHaveBeenCalled()

		await t.http().delete(`/api/v1/projects/${created.body.result.id}`).set(auth).expect(200)
		await t.http().delete(`/api/v1/media/${media.id}`).set(auth).expect(200)
		expect(t.s3.delete).toHaveBeenCalledWith(media.storageKey)
	})

	it.each([
		[
			'homes',
			(mediaId: string) =>
				t.prisma.home.create({
					data: {
						title: 'H',
						content: 'c',
						subtitles: [],
						featuredSkills: [],
						profileImageId: mediaId,
					},
				}),
		],
		[
			'about',
			(mediaId: string) =>
				t.prisma.about.create({
					data: { title: 'A', content: 'c', highlights: [], skills: [], profileImageId: mediaId },
				}),
		],
		[
			'skills',
			(mediaId: string) => t.prisma.skill.create({ data: { name: 'S', category: 'C', mediaId } }),
		],
		[
			'services',
			(mediaId: string) =>
				t.prisma.service.create({
					data: { title: 'S', description: 'd', features: [], imageId: mediaId },
				}),
		],
		[
			'education',
			(mediaId: string) =>
				t.prisma.education.create({
					data: {
						degree: 'D',
						university: 'U',
						fieldOfStudy: 'F',
						location: 'L',
						description: [],
						achievements: [],
						focusAreas: [],
						startDate: new Date('2020-01-01'),
						logoId: mediaId,
					},
				}),
		],
		[
			'experiences',
			(mediaId: string) =>
				t.prisma.experience.create({
					data: {
						title: 'T',
						organization: 'O',
						location: 'L',
						employmentType: 'FULL_TIME',
						description: [],
						achievements: [],
						technologies: [],
						startDate: new Date('2024-01-01'),
						logoId: mediaId,
					},
				}),
		],
		[
			'projectsHero',
			(mediaId: string) =>
				t.prisma.project.create({
					data: {
						slug: 'hero',
						title: 'T',
						subtitle: 'S',
						category: 'C',
						descriptions: [],
						heroImageId: mediaId,
					},
				}),
		],
		[
			'resume',
			(mediaId: string) => t.prisma.resume.create({ data: { mediaId, competencies: [] } }),
		],
	])('refuses to delete media a live %s record uses', async (relation, use) => {
		const media = await upload()
		const record = await use(media.id)

		const blocked = await t.http().delete(`/api/v1/media/${media.id}`).set(auth).expect(409)
		expect(blocked.body.message).toContain(relation)

		// A soft deleted user of the file no longer holds it.
		const table = relation === 'resume' ? 'resume' : undefined
		const model =
			{
				homes: t.prisma.home,
				about: t.prisma.about,
				skills: t.prisma.skill,
				services: t.prisma.service,
				education: t.prisma.education,
				experiences: t.prisma.experience,
				projectsHero: t.prisma.project,
				resume: t.prisma.resume,
			}[relation as 'homes'] ?? table

		await (model as { update: (args: unknown) => Promise<unknown> }).update({
			where: { id: (record as { id: string }).id },
			data: { deletedAt: new Date() },
		})

		await t.http().delete(`/api/v1/media/${media.id}`).set(auth).expect(200)
	})

	it('counts a gallery use only while its project is live', async () => {
		const media = await upload()
		const project = await t.prisma.project.create({
			data: { slug: 'g', title: 'T', subtitle: 'S', category: 'C', descriptions: [] },
		})
		await t.prisma.projectGallery.create({ data: { projectId: project.id, mediaId: media.id } })

		const blocked = await t.http().delete(`/api/v1/media/${media.id}`).set(auth).expect(409)
		expect(blocked.body.message).toContain('projectGalleries (1)')

		await t.prisma.project.update({ where: { id: project.id }, data: { deletedAt: new Date() } })
		await t.http().delete(`/api/v1/media/${media.id}`).set(auth).expect(200)
	})

	it('hides soft deleted media from public project galleries', async () => {
		const media = await upload()
		const created = await t
			.http()
			.post('/api/v1/projects')
			.set(auth)
			.send({
				slug: 'gallery',
				title: 'T',
				subtitle: 'S',
				category: 'C',
				descriptions: ['D'],
				isPublished: true,
			})
			.expect(201)
		await t
			.http()
			.post(`/api/v1/projects/${created.body.result.id}/gallery`)
			.set(auth)
			.send({ mediaId: media.id })
			.expect(201)

		expect(
			(await t.http().get('/api/v1/projects/published/gallery')).body.result.gallery,
		).toHaveLength(1)

		await t.prisma.media.update({ where: { id: media.id }, data: { deletedAt: new Date() } })

		expect(
			(await t.http().get('/api/v1/projects/published/gallery')).body.result.gallery,
		).toHaveLength(0)
	})
})
