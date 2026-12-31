import { UserRole, UserStatus } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
	authHeaders,
	bootApp,
	createUser,
	refreshIdToken,
	resetState,
	type TestApp,
} from './helpers'

describe('authentication and roles (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.prisma))

	it('rejects requests without a token', async () => {
		await t.http().get('/api/v1/projects').expect(401)
	})

	it('rejects a forged token', async () => {
		await t.http().get('/api/v1/projects').set('Authorization', 'Bearer not-a-token').expect(401)
	})

	it('lets public routes through without a token', async () => {
		await t.http().get('/api/v1/projects/published').expect(200)
	})

	it('forbids a USER on editor routes', async () => {
		const { auth } = await createUser(t.prisma, UserRole.USER)

		await t.http().get('/api/v1/projects').set(auth).expect(403)
	})

	it('allows an EDITOR on editor routes but not on admin routes', async () => {
		const { auth } = await createUser(t.prisma, UserRole.EDITOR)

		await t.http().get('/api/v1/projects').set(auth).expect(200)
		await t.http().get('/api/v1/users').set(auth).expect(403)
	})

	it('allows an ADMIN everywhere', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)

		await t.http().get('/api/v1/users').set(auth).expect(200)
	})

	it('rejects an account that was switched off after it signed in', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)
		await t.prisma.user.update({ where: { id: user.id }, data: { status: UserStatus.SUSPENDED } })

		const res = await t.http().get('/api/v1/users').set(auth).expect(401)

		expect(JSON.stringify(res.body)).toContain('Your account is inactive.')
	})

	it.each([UserStatus.INACTIVE, UserStatus.SUSPENDED])(
		'refuses a %s account at sign in and records nothing',
		async status => {
			const { auth, user } = await createUser(t.prisma, UserRole.EDITOR, status)

			const res = await t.http().post('/api/v1/auth/login').set(auth).expect(401)

			expect(JSON.stringify(res.body)).toContain('Your account is inactive.')
			expect(await t.prisma.session.count({ where: { userId: user.id } })).toBe(0)
			expect(await t.prisma.auditLog.count({ where: { actorId: user.id } })).toBe(0)

			const after = await t.prisma.user.findUniqueOrThrow({ where: { id: user.id } })
			expect(after.lastLoginAt).toEqual(user.lastLoginAt)
		},
	)

	it('signs in an active account with a session of its own each time', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.EDITOR)
		expect(await t.prisma.session.count({ where: { userId: user.id } })).toBe(1)

		await t.http().post('/api/v1/auth/login').set(auth).expect(201)

		expect(await t.prisma.session.count({ where: { userId: user.id } })).toBe(2)
	})

	it('rejects an unverified email even for a stored account', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN, UserStatus.ACTIVE, {
			verified: false,
		})

		await t.http().get('/api/v1/users').set(auth).expect(401)
	})

	it('revokes the session on logout', async () => {
		const { auth } = await createUser(t.prisma, UserRole.EDITOR)

		await t.http().get('/api/v1/auth/me').set(auth).expect(200)
		await t.http().post('/api/v1/auth/logout').set(auth).expect(204)
		await t.http().get('/api/v1/auth/me').set(auth).expect(401)
	})

	it('rejects tokens refreshed after logout', async () => {
		const { auth, refreshToken, sessionId } = await createUser(t.prisma, UserRole.EDITOR)

		await t.http().post('/api/v1/auth/logout').set(auth).expect(204)

		const fresh = await refreshIdToken(refreshToken)

		if (fresh) await t.http().get('/api/v1/auth/me').set(authHeaders(fresh, sessionId)).expect(401)
	})

	it('records the login in the audit log with the actor name', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.EDITOR)

		await t.http().post('/api/v1/auth/login').set(auth).expect(201)

		const entries = await t.prisma.auditLog.findMany({
			where: { actorId: user.id, action: 'LOGIN' },
		})
		expect(entries.length).toBeGreaterThan(0)
		expect(entries.every(entry => entry.actor === user.displayName)).toBe(true)
	})

	it('never exposes session token hashes', async () => {
		const { auth } = await createUser(t.prisma, UserRole.ADMIN)

		const res = await t.http().get('/api/v1/auth/sessions').set(auth).expect(200)

		expect(res.body.result.length).toBeGreaterThan(0)
		expect(JSON.stringify(res.body)).not.toContain('tokenHash')
	})
})
