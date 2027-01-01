import { AuditAction, UserRole } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

type Entry = { actor: string; actorEmail: string | null; actorId: string | null; entity: string }

describe('Audit logs (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.prisma))

	const list = async (auth: Record<string, string>, search?: string) => {
		const res = await t
			.http()
			.get('/api/v1/audit-logs')
			.query(search ? { search } : {})
			.set(auth)
			.expect(200)

		return res.body.result as Entry[]
	}

	it('names the actor of a content change by display name, with their email', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)

		await t
			.http()
			.post('/api/v1/projects')
			.set(auth)
			.send({
				slug: 'audit',
				title: 'Audit',
				subtitle: 'Trail',
				category: 'Backend',
				descriptions: ['x'],
				tags: ['audit'],
				sortOrder: 1,
			})
			.expect(201)

		const stored = await t.prisma.auditLog.findFirst({ where: { entity: 'Project' } })
		expect(stored).toMatchObject({ actor: user.displayName, actorId: user.id })

		const project = (await list(auth)).find(entry => entry.entity === 'Project')
		expect(project).toMatchObject({ actor: user.displayName, actorEmail: user.email })
	})

	it('shows older entries that saved only an email under the same name', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)
		await t.prisma.auditLog.create({
			data: { action: AuditAction.UPDATE, entity: 'Contact', entityId: 'c1', actor: user.email },
		})

		const [entry] = await list(auth, 'Contact')
		expect(entry).toMatchObject({ actor: user.displayName, actorEmail: user.email })
	})

	it('finds entries by the actor name, whichever way they were saved', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)
		await t.prisma.auditLog.createMany({
			data: [
				{ action: AuditAction.UPDATE, entity: 'Contact', entityId: 'c1', actor: user.email },
				{
					action: AuditAction.LOGIN,
					entity: 'User',
					entityId: user.id,
					actor: 'x',
					actorId: user.id,
				},
			],
		})

		const entries = await list(auth, user.displayName)
		// The helper's own sign in is also an entry of this actor, so the two saved ones are among them.
		expect(entries.map(entry => entry.entity)).toEqual(expect.arrayContaining(['Contact', 'User']))
	})

	it('filters by action, entity text and date range, orders by time and pages with a total', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await t.prisma.auditLog.deleteMany()

		const base = { actor: 'System' }
		await t.prisma.auditLog.createMany({
			data: [
				{
					...base,
					action: AuditAction.CREATE,
					entity: 'Contact',
					entityId: '1',
					createdAt: new Date('2026-01-01T10:00:00Z'),
				},
				{
					...base,
					action: AuditAction.UPDATE,
					entity: 'Contact',
					entityId: '2',
					createdAt: new Date('2026-01-02T10:00:00Z'),
				},
				{
					...base,
					action: AuditAction.UPDATE,
					entity: 'Project',
					entityId: '3',
					createdAt: new Date('2026-01-03T10:00:00Z'),
				},
				{
					...base,
					action: AuditAction.DELETE,
					entity: 'Project',
					entityId: '4',
					createdAt: new Date('2026-01-04T10:00:00Z'),
				},
			],
		})

		const fetch = async (query: Record<string, string>) => {
			const res = await t.http().get('/api/v1/audit-logs').query(query).set(auth).expect(200)

			return {
				ids: res.body.result.map((entry: { entityId: string }) => entry.entityId),
				count: res.body.count,
			}
		}

		expect(await fetch({ action: 'UPDATE', sortOrder: 'asc' })).toEqual({
			ids: ['2', '3'],
			count: 2,
		})
		expect(await fetch({ entity: 'PROJ', sortOrder: 'asc' })).toEqual({ ids: ['3', '4'], count: 2 })
		expect(await fetch({ from: '2026-01-02', to: '2026-01-03', sortOrder: 'asc' })).toEqual({
			ids: ['2', '3'],
			count: 2,
		})
		expect(await fetch({ sortOrder: 'desc', limit: '2', page: '1' })).toMatchObject({
			ids: ['4', '3'],
			count: 4,
		})
		expect(await fetch({ sortOrder: 'desc', limit: '2', page: '2' })).toMatchObject({
			ids: ['2', '1'],
			count: 4,
		})
		expect(await fetch({ search: '100%' })).toMatchObject({ ids: [], count: 0 })
	})
})
