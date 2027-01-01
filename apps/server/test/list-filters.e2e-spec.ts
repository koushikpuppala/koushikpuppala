import { UserRole } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

describe('admin list filters (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.prisma))

	const contact = (email: string, createdAt: string) =>
		t.prisma.contact.create({
			data: {
				name: 'Ada',
				email,
				subject: 'Hello',
				message: 'A message long enough.',
				createdAt: new Date(createdAt),
			},
		})

	it('filters contacts by a date range instead of rejecting it', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await contact('early@example.test', '2026-09-01T10:00:00Z')
		await contact('inside@example.test', '2026-10-05T10:00:00Z')

		const res = await t
			.http()
			.get('/api/v1/contacts?from=2026-10-04&to=2026-10-09')
			.set(auth)
			.expect(200)

		expect(res.body.result.items.map((c: { email: string }) => c.email)).toEqual([
			'inside@example.test',
		])
	})

	it('rejects a date that is not a date', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)

		await t.http().get('/api/v1/contacts?from=yesterday').set(auth).expect(400)
	})

	it('filters users by a date range', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)

		const none = await t
			.http()
			.get('/api/v1/users?from=2020-01-01&to=2020-01-31')
			.set(auth)
			.expect(200)
		const all = await t.http().get('/api/v1/users').set(auth).expect(200)

		expect(none.body.result.items).toHaveLength(0)
		expect(all.body.result.items).toHaveLength(1)
	})

	it('pages at 10 by default and reports the total', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		for (let i = 0; i < 12; i++)
			await contact(
				`sender${i}@example.test`,
				`2026-10-${String(i + 1).padStart(2, '0')}T10:00:00Z`,
			)

		const first = await t.http().get('/api/v1/contacts').set(auth).expect(200)
		const second = await t.http().get('/api/v1/contacts?page=2').set(auth).expect(200)

		expect(first.body.result.items).toHaveLength(10)
		expect(second.body.result.items).toHaveLength(2)
		expect(first.body.result.pagination).toMatchObject({ total: 12, totalPages: 2, limit: 10 })
	})

	it('sorts by a whitelisted column and rejects any other', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await contact('bravo@example.test', '2026-10-01T10:00:00Z')
		await contact('alpha@example.test', '2026-10-02T10:00:00Z')
		await contact('charlie@example.test', '2026-10-03T10:00:00Z')

		const emails = async (query: string) => {
			const res = await t.http().get(`/api/v1/contacts?${query}`).set(auth).expect(200)

			return res.body.result.items.map((c: { email: string }) => c.email)
		}

		expect(await emails('sortBy=email&sortOrder=asc')).toEqual([
			'alpha@example.test',
			'bravo@example.test',
			'charlie@example.test',
		])
		expect(await emails('sortBy=email&sortOrder=desc')).toEqual([
			'charlie@example.test',
			'bravo@example.test',
			'alpha@example.test',
		])
		expect(await emails('')).toEqual([
			'charlie@example.test',
			'alpha@example.test',
			'bravo@example.test',
		])

		await t.http().get('/api/v1/contacts?sortBy=ipAddress').set(auth).expect(400)
		await t.http().get('/api/v1/contacts?sortBy=email&sortOrder=sideways').set(auth).expect(400)
	})

	it('counts unread, urgent and resolved contacts across the whole inbox', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const base = { name: 'Ada', subject: 'Hello', message: 'A message long enough.' }
		await t.prisma.contact.createMany({
			data: [
				{ ...base, email: 'a@example.test', priority: 'URGENT' },
				{ ...base, email: 'b@example.test', priority: 'HIGH', status: 'RESOLVED' },
				{ ...base, email: 'c@example.test', status: 'READ' },
			],
		})

		const res = await t.http().get('/api/v1/contacts?search=c@example').set(auth).expect(200)

		expect(res.body.result.items).toHaveLength(1)
		expect(res.body.result).toMatchObject({ unreadCount: 1, urgentCount: 2, resolvedCount: 1 })
	})

	it('counts users by role and status across every user', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await createUser(t.prisma, UserRole.EDITOR)
		await createUser(t.prisma, UserRole.EDITOR, 'SUSPENDED')
		await createUser(t.prisma, UserRole.ADMIN, 'INACTIVE')

		const res = await t.http().get('/api/v1/users?role=ADMIN').set(auth).expect(200)

		expect(res.body.result.items).toHaveLength(2)
		expect(res.body.result).toMatchObject({
			adminCount: 2,
			activeAdminCount: 1,
			editorCount: 2,
			activeCount: 2,
		})
		expect(res.body.result.pagination.total).toBe(2)
	})

	it('searches social links', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await t.prisma.social.createMany({
			data: [
				{ platform: 'GITHUB', url: 'https://github.com/ada', label: 'Code' },
				{ platform: 'LINKEDIN', url: 'https://linkedin.com/in/ada', handle: 'ada-lovelace' },
			],
		})

		const platforms = async (search: string) => {
			const res = await t.http().get(`/api/v1/socials?search=${search}`).set(auth).expect(200)

			return res.body.result.items.map((s: { platform: string }) => s.platform)
		}

		expect(await platforms('code')).toEqual(['GITHUB'])
		expect(await platforms('LOVELACE')).toEqual(['LINKEDIN'])
		expect(await platforms('linkedin.com')).toEqual(['LINKEDIN'])
	})

	it('searches social links for text that holds LIKE wildcards literally', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await t.prisma.social.createMany({
			data: [
				{ platform: 'GITHUB', url: 'https://github.com/a', label: '50% off' },
				{ platform: 'LINKEDIN', url: 'https://linkedin.com/in/a', label: '50 dollars' },
				{ platform: 'EMAIL', url: 'mailto:a@example.com', label: 'a_b' },
				{ platform: 'TWITTER', url: 'https://twitter.com/a', label: 'aXb' },
			],
		})

		const labels = async (search: string) => {
			const res = await t.http().get(`/api/v1/socials?search=${search}`).set(auth).expect(200)

			return res.body.result.items.map((s: { label: string }) => s.label)
		}

		expect(await labels('50%25')).toEqual(['50% off'])
		expect(await labels('a_b')).toEqual(['a_b'])
	})

	it('pages social links sorted by a boolean column', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const platforms = ['GITHUB', 'LINKEDIN', 'EMAIL', 'TWITTER', 'DISCORD'] as const
		const created = []

		for (const [index, platform] of platforms.entries())
			created.push(
				await t.prisma.social.create({
					data: { platform, url: `https://example.com/${platform}`, isVisible: index % 2 === 0 },
				}),
			)

		const idsWhere = (isVisible: boolean) =>
			created
				.filter(social => social.isVisible === isVisible)
				.map(social => social.id)
				.sort()

		const pageIds = async (sortOrder: string, page: number) => {
			const res = await t
				.http()
				.get(`/api/v1/socials?sortBy=isVisible&sortOrder=${sortOrder}&limit=2&page=${page}`)
				.set(auth)
				.expect(200)

			return {
				ids: res.body.result.items.map((s: { id: string }) => s.id),
				total: res.body.result.pagination.total,
			}
		}

		for (const [sortOrder, expected] of [
			['asc', [...idsWhere(false), ...idsWhere(true)]],
			['desc', [...idsWhere(true), ...idsWhere(false)]],
		] as const) {
			const pages = await Promise.all([1, 2, 3, 4].map(page => pageIds(sortOrder, page)))

			expect(pages.flatMap(page => page.ids)).toEqual(expected)
			expect(pages.map(page => page.total)).toEqual([5, 5, 5, 5])
			expect(pages.map(page => page.ids.length)).toEqual([2, 2, 1, 0])
		}
	})

	it.each([
		[
			'education',
			(index: number, isPublished: boolean) =>
				t.prisma.education.create({
					data: {
						degree: `Degree ${index}`,
						university: `University ${index}`,
						fieldOfStudy: 'CS',
						location: 'London',
						description: [],
						achievements: [],
						focusAreas: [],
						startDate: new Date('2019-01-01'),
						isPublished,
					},
				}),
		],
		[
			'experience',
			(index: number, isPublished: boolean) =>
				t.prisma.experience.create({
					data: {
						title: `Role ${index}`,
						organization: `Org ${index}`,
						employmentType: 'FULL_TIME',
						location: 'Remote',
						description: [],
						achievements: [],
						technologies: [],
						startDate: new Date('2024-01-01'),
						isPublished,
					},
				}),
		],
		[
			'services',
			(index: number, isPublished: boolean) =>
				t.prisma.service.create({
					data: { title: `Service ${index}`, description: 'Body', features: [], isPublished },
				}),
		],
		[
			'metadata',
			(index: number, isPublished: boolean) =>
				t.prisma.metadata.create({
					data: { type: 'PAGE', key: `/page-${index}`, value: {}, isPublished },
				}),
		],
		[
			'skills',
			(index: number, isPublished: boolean) =>
				t.prisma.skill.create({
					data: { name: `Skill ${index}`, category: 'Languages', isPublished },
				}),
		],
		[
			'skills',
			(index: number, featured: boolean) =>
				t.prisma.skill.create({
					data: { name: `Skill ${index}`, category: 'Languages', featured },
				}),
			'featured',
		],
	])('pages %s sorted by a boolean column', async (path, make, column = 'isPublished') => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const created = []

		for (const index of [0, 1, 2, 3, 4]) created.push(await make(index, index % 2 === 0))

		const idsWhere = (isPublished: boolean) =>
			created
				.filter(record => (record as Record<string, unknown>)[column] === isPublished)
				.map(record => record.id)
				.sort()

		const pageOf = async (sortOrder: string, page: number) => {
			const res = await t
				.http()
				.get(`/api/v1/${path}?sortBy=${column}&sortOrder=${sortOrder}&limit=2&page=${page}`)
				.set(auth)
				.expect(200)

			return res.body.result
		}

		for (const [sortOrder, expected] of [
			['asc', [...idsWhere(false), ...idsWhere(true)]],
			['desc', [...idsWhere(true), ...idsWhere(false)]],
		] as const) {
			const pages = await Promise.all([1, 2, 3].map(page => pageOf(sortOrder, page)))

			expect(pages.flatMap(page => page.items.map((item: { id: string }) => item.id))).toEqual(
				expected,
			)
			expect(pages.map(page => page.pagination.total)).toEqual([5, 5, 5])
		}
	})

	it('finds metadata records by their exact keys', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await t.prisma.metadata.createMany({
			data: [
				{ type: 'PAGE', key: '/', value: {} },
				{ type: 'PAGE', key: '/about', value: {} },
				{ type: 'PAGE', key: '/about/team', value: {} },
			],
		})

		const keys = async (query: string) => {
			const res = await t.http().get(`/api/v1/metadata?${query}`).set(auth).expect(200)

			return res.body.result.items.map((m: { key: string }) => m.key).sort()
		}

		expect(await keys('key=%2F')).toEqual(['/'])
		expect(await keys('key=%2F&key=%2Fabout')).toEqual(['/', '/about'])
	})

	it('accepts a mailto address for an Email social link', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)

		await t
			.http()
			.post('/api/v1/socials')
			.set(auth)
			.send({ platform: 'EMAIL', url: 'mailto:hello@example.test' })
			.expect(201)
		await t
			.http()
			.post('/api/v1/socials')
			.set(auth)
			.send({ platform: 'GITHUB', url: 'not a url' })
			.expect(400)
	})

	it.each(['mailto:a@b', 'mailto:a@b..c', 'mailto:a@.b.c', 'mailto:a b@c.d'])(
		'refuses the malformed mailto address %s',
		async url => {
			const { auth } = await createUser(t.prisma, UserRole.ADMIN)

			const res = await t
				.http()
				.post('/api/v1/socials')
				.set(auth)
				.send({ platform: 'EMAIL', url })
				.expect(400)
			expect(JSON.stringify(res.body)).toMatch(/http\(s\) URL or a mailto: address/)
		},
	)

	it('reads isPublished=false as false', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const base = { features: [], description: 'Text' }
		await t.prisma.service.create({ data: { ...base, title: 'Draft', isPublished: false } })
		await t.prisma.service.create({ data: { ...base, title: 'Live', isPublished: true } })

		const res = await t.http().get('/api/v1/services?isPublished=false').set(auth).expect(200)

		expect(res.body.result.items.map((s: { title: string }) => s.title)).toEqual(['Draft'])
	})
})
