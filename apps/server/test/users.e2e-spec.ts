import { UserRole } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

describe('user management (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.prisma))

	it('creates a Firebase and database user, then deletes both', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)

		const created = await t
			.http()
			.post('/api/v1/users')
			.set(auth)
			.send({
				fullName: 'New Editor',
				email: 'new.editor@example.test',
				password: 'long-password-123',
				role: 'EDITOR',
			})
			.expect(201)
		const id = created.body.result.id

		await t.http().delete(`/api/v1/users/${id}`).set(auth).expect(204)
		expect(await t.prisma.user.findUnique({ where: { id } })).toBeNull()
	})

	it('stops an admin from demoting or deleting their own account', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)

		const demote = await t
			.http()
			.patch(`/api/v1/users/${user.id}`)
			.set(auth)
			.send({ role: 'EDITOR' })
			.expect(400)
		expect(demote.body.message).toMatch(/cannot demote their own/i)

		await t.http().delete(`/api/v1/users/${user.id}`).set(auth).expect(400)
	})

	it('stops an admin from deactivating their own account', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)

		const deactivate = await t
			.http()
			.patch(`/api/v1/users/${user.id}`)
			.set(auth)
			.send({ status: 'INACTIVE' })
			.expect(400)
		expect(deactivate.body.message).toMatch(/cannot deactivate their own/i)

		const stored = await t.prisma.user.findUnique({ where: { id: user.id } })
		expect(stored?.status).toBe('ACTIVE')
	})

	it('lets an admin demote another admin', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		const { user: other } = await createUser(t.prisma, UserRole.ADMIN)

		await t.http().patch(`/api/v1/users/${other.id}`).set(auth).send({ role: 'EDITOR' }).expect(200)
	})

	it('refuses a second account whose email differs only in letter case', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)

		const res = await t
			.http()
			.post('/api/v1/users')
			.set(auth)
			.send({
				fullName: 'Copy',
				email: user.email.toUpperCase(),
				password: 'long-password-123',
				role: 'EDITOR',
			})
			.expect(409)
		expect(res.body.message).toMatch(/already exists/i)
	})

	it('ends every session of an account when an admin suspends it', async () => {
		const { auth, user: admin } = await createUser(t.prisma, UserRole.ADMIN)
		const { user: editor, sessionId } = await createUser(t.prisma, UserRole.EDITOR)

		await t
			.http()
			.patch(`/api/v1/users/${editor.id}`)
			.set(auth)
			.send({ status: 'SUSPENDED' })
			.expect(200)

		const ended = await t.prisma.session.findUnique({ where: { id: sessionId } })
		expect(ended).toMatchObject({ revoked: true, revokedBy: admin.id })
		expect(ended?.revokedAt).toBeInstanceOf(Date)
	})

	it('counts roles and active accounts over the whole table, whatever the filter', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)
		await createUser(t.prisma, UserRole.EDITOR)
		await createUser(t.prisma, UserRole.EDITOR, 'INACTIVE')

		const res = await t.http().get('/api/v1/users?role=EDITOR').set(auth).expect(200)

		expect(res.body.result).toMatchObject({
			adminCount: 1,
			activeAdminCount: 1,
			editorCount: 2,
			activeCount: 2,
			pagination: { total: 2 },
		})
	})

	it('treats a percent sign in the search as a literal character', async () => {
		const { auth, user: admin } = await createUser(t.prisma, UserRole.ADMIN)
		const { user: editor } = await createUser(t.prisma, UserRole.EDITOR)
		await t.prisma.user.update({ where: { id: admin.id }, data: { displayName: '100% admin' } })
		await t.prisma.user.update({ where: { id: editor.id }, data: { displayName: '100 percent' } })

		const res = await t.http().get('/api/v1/users?search=100%25').set(auth).expect(200)

		expect(res.body.result.items.map((item: { name: string }) => item.name)).toEqual(['100% admin'])
	})
})
