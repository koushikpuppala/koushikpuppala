import { UserRole, UserStatus } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import {
	authHeaders,
	bootApp,
	createUser,
	refreshIdToken,
	resetState,
	type TestApp,
	found,
} from './helpers'

describe('authentication and roles (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.db))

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
		const { auth } = await createUser(t.db, UserRole.USER)

		await t.http().get('/api/v1/projects').set(auth).expect(403)
	})

	it('allows an EDITOR on editor routes but not on admin routes', async () => {
		const { auth } = await createUser(t.db, UserRole.EDITOR)

		await t.http().get('/api/v1/projects').set(auth).expect(200)
		await t.http().get('/api/v1/users').set(auth).expect(403)
	})

	it('allows an ADMIN everywhere', async () => {
		const { auth } = await createUser(t.db, UserRole.ADMIN)

		await t.http().get('/api/v1/users').set(auth).expect(200)
	})

	it('rejects an account that was switched off after it signed in', async () => {
		const { auth, user } = await createUser(t.db, UserRole.ADMIN)
		await t.db.User.where({ id: user.id }).updateFirst({ status: UserStatus.SUSPENDED })

		const res = await t.http().get('/api/v1/users').set(auth).expect(401)

		expect(JSON.stringify(res.body)).toContain('Your account is inactive.')
	})

	it.each([UserStatus.INACTIVE, UserStatus.SUSPENDED])(
		'refuses a %s account at sign in and records nothing',
		async status => {
			const { auth, user } = await createUser(t.db, UserRole.EDITOR, status)

			const res = await t.http().post('/api/v1/auth/login').set(auth).expect(401)

			expect(JSON.stringify(res.body)).toContain('Your account is inactive.')
			expect(
				(await t.db.Session.where({ userId: user.id }).aggregate(a => ({ count: a.count() })))
					.count,
			).toBe(0)
			expect(
				(await t.db.AuditLog.where({ actorId: user.id }).aggregate(a => ({ count: a.count() })))
					.count,
			).toBe(0)

			const after = found(await t.db.User.where({ id: user.id }).first())
			expect(after.lastLoginAt).toEqual(user.lastLoginAt)
		},
	)

	it('signs in an active account with a session of its own each time', async () => {
		const { auth, user } = await createUser(t.db, UserRole.EDITOR)
		expect(
			(await t.db.Session.where({ userId: user.id }).aggregate(a => ({ count: a.count() }))).count,
		).toBe(1)

		await t.http().post('/api/v1/auth/login').set(auth).expect(201)

		expect(
			(await t.db.Session.where({ userId: user.id }).aggregate(a => ({ count: a.count() }))).count,
		).toBe(2)
	})

	it('rejects an unverified email even for a stored account', async () => {
		const { auth } = await createUser(t.db, UserRole.ADMIN, UserStatus.ACTIVE, {
			verified: false,
		})

		await t.http().get('/api/v1/users').set(auth).expect(401)
	})

	it('revokes the session on logout', async () => {
		const { auth } = await createUser(t.db, UserRole.EDITOR)

		await t.http().get('/api/v1/auth/me').set(auth).expect(200)
		await t.http().post('/api/v1/auth/logout').set(auth).expect(204)
		await t.http().get('/api/v1/auth/me').set(auth).expect(401)
	})

	it('rejects tokens refreshed after logout', async () => {
		const { auth, refreshToken, sessionId } = await createUser(t.db, UserRole.EDITOR)

		await t.http().post('/api/v1/auth/logout').set(auth).expect(204)

		const fresh = await refreshIdToken(refreshToken)

		if (fresh) await t.http().get('/api/v1/auth/me').set(authHeaders(fresh, sessionId)).expect(401)
	})

	it('records the login in the audit log with the actor name', async () => {
		const { auth, user } = await createUser(t.db, UserRole.EDITOR)

		await t.http().post('/api/v1/auth/login').set(auth).expect(201)

		const entries = await t.db.AuditLog.where({ actorId: user.id, action: 'LOGIN' }).all()
		expect(entries.length).toBeGreaterThan(0)
		expect(entries.every(entry => entry.actor === user.displayName)).toBe(true)
	})

	it('never exposes session token hashes', async () => {
		const { auth } = await createUser(t.db, UserRole.ADMIN)

		const res = await t.http().get('/api/v1/auth/sessions').set(auth).expect(200)

		expect(res.body.result.length).toBeGreaterThan(0)
		expect(JSON.stringify(res.body)).not.toContain('tokenHash')
	})
})
