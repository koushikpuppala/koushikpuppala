import { UserRole } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

const MISSING = '00000000-0000-4000-8000-000000000000'

describe('about record lifecycle (e2e)', () => {
	let t: TestApp
	let auth: Record<string, string>

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(async () => {
		await resetState(t.prisma)
		;({ auth } = await createUser(t.prisma, UserRole.ADMIN))
	})

	const image = () =>
		t.prisma.media.create({
			data: {
				fileName: 'me.png',
				originalName: 'me.png',
				size: 1024,
				mimeType: 'image/png',
				extension: 'png',
				bucket: 'test-bucket',
				storageKey: 'general/me.png',
				url: 'https://cdn.test/general/me.png',
				type: 'IMAGE',
			},
		})

	it('keeps JSON and list fields a patch leaves out and returns the linked image', async () => {
		const media = await image()
		const stats = [{ label: 'Years', value: '9' }]
		const pillars = [{ title: 'Craft', description: 'Careful work' }]
		const about = await t.prisma.about.create({
			data: {
				title: 'About',
				content: 'Body',
				highlights: ['a', 'b'],
				skills: [],
				stats,
				pillars,
				profileImageId: media.id,
			},
		})

		const patched = await t
			.http()
			.patch(`/api/v1/about/${about.id}`)
			.set(auth)
			.send({ title: 'About me' })
			.expect(200)

		expect(patched.body.result).toMatchObject({
			title: 'About me',
			stats,
			pillars,
			highlights: ['a', 'b'],
			isPublished: false,
			profileImage: { id: media.id, url: media.url },
		})

		const found = await t.http().get(`/api/v1/about/${about.id}`).set(auth).expect(200)

		expect(found.body.result).toMatchObject({ title: 'About me', stats, pillars })

		const created = await t
			.http()
			.post('/api/v1/about')
			.set(auth)
			.send({ title: 'Second', content: 'Body', highlights: ['x'], profileImageId: media.id })
			.expect(201)

		expect(created.body.result).toMatchObject({
			highlights: ['x'],
			skills: [],
			sortOrder: 0,
			isPublished: false,
			profileImage: { id: media.id },
		})

		await t.http().patch(`/api/v1/about/${MISSING}`).set(auth).send({ title: 'x' }).expect(404)
	})

	it('publishes the record and serves only the public image fields', async () => {
		const media = await image()
		const created = await t
			.http()
			.post('/api/v1/about')
			.set(auth)
			.send({ title: 'About', content: 'Body', profileImageId: media.id })
			.expect(201)

		await t
			.http()
			.get('/api/v1/about/published')
			.expect(200)
			.expect(res => {
				expect(res.body.result).toBeNull()
			})

		await t.http().patch(`/api/v1/about/${created.body.result.id}/publish`).set(auth).expect(200)

		const published = await t.http().get('/api/v1/about/published').expect(200)

		expect(published.body.result.title).toBe('About')
		expect(Object.keys(published.body.result.profileImage).sort()).toEqual([
			'altText',
			'fileName',
			'height',
			'id',
			'url',
			'width',
		])
	})

	it('soft deletes a record so it is no longer found or listed', async () => {
		const created = await t
			.http()
			.post('/api/v1/about')
			.set(auth)
			.send({ title: 'About', content: 'Body' })
			.expect(201)
		const { id } = created.body.result

		await t.http().delete(`/api/v1/about/${id}`).set(auth).expect(200)
		await t.http().get(`/api/v1/about/${id}`).set(auth).expect(404)

		const list = await t.http().get('/api/v1/about').set(auth).expect(200)

		expect(list.body.result.items).toEqual([])
	})

	it('searches title and content without treating LIKE wildcards as patterns', async () => {
		for (const title of ['100% sure', '100 percent'])
			await t.http().post('/api/v1/about').set(auth).send({ title, content: 'Body' }).expect(201)

		const list = await t.http().get('/api/v1/about?search=100%25').set(auth).expect(200)

		expect(list.body.result.items.map((item: { title: string }) => item.title)).toEqual([
			'100% sure',
		])
	})
})
