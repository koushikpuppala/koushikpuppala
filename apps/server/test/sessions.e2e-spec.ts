import { UserRole } from '@repo/prisma'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
	authHeaders,
	bootApp,
	createUser,
	refreshIdToken,
	resetState,
	signIn,
	startSession,
	type TestApp,
} from './helpers'

const REFUSED = 'Session has been revoked or expired.'

// Firebase cancels refresh tokens by the second, so a check made right after a cancel has to wait.
const aMomentLater = () => new Promise(resolve => setTimeout(resolve, 1100))

describe('a session is one sign in, named by its own id (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.prisma))
	afterEach(() => vi.useRealTimers())

	const me = (auth: Record<string, string>) => t.http().get('/api/v1/auth/me').set(auth)

	const logout = (auth: Record<string, string>) =>
		t.http().post('/api/v1/auth/logout').set(auth).expect(204)

	const rows = (userId: string) =>
		t.prisma.session.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } })

	const writes = async () => ({
		sessions: await t.prisma.session.count(),
		audit: await t.prisma.auditLog.count(),
	})

	const refusedWith = async (auth: Record<string, string>, sentence = REFUSED) => {
		const before = await writes()
		const res = await me(auth).expect(401)

		expect(JSON.stringify(res.body)).toContain(sentence)
		expect(await writes()).toEqual(before)
	}

	// Two sign ins by one account, with no pause between them.
	const onTwoDevices = async () => {
		const account = await createUser(t.prisma, UserRole.EDITOR)
		const second = await signIn(account.user.email)

		return { account, second }
	}

	it('makes a new session for every login, even with the very same token', async () => {
		const account = await createUser(t.prisma, UserRole.EDITOR)

		const first = await startSession(account.token)
		const second = await startSession(account.token)

		expect(new Set([account.sessionId, first, second]).size).toBe(3)
		expect(await rows(account.user.id)).toHaveLength(3)

		const hashes = (await rows(account.user.id)).map(row => row.tokenHash)
		expect(new Set(hashes).size).toBe(3)

		await logout(authHeaders(account.token, first))

		await me(authHeaders(account.token, first)).expect(401)
		await me(authHeaders(account.token, second)).expect(200)
		await me(account.auth).expect(200)
	})

	it('answers a login with the account and a flat sessionId', async () => {
		const account = await createUser(t.prisma, UserRole.EDITOR)

		const res = await t
			.http()
			.post('/api/v1/auth/login')
			.set(authHeaders(account.token, 'a-stale-id'))
			.expect(201)

		expect(res.body.result).toMatchObject({ email: account.user.email })
		expect(res.body.result.sessionId).toMatch(/^[0-9a-f-]{36}$/)
	})

	it('lists two sign ins of one second as two sessions and ends only one', async () => {
		const { account, second } = await onTwoDevices()
		const admin = await createUser(t.prisma, UserRole.ADMIN)

		const listed = (await t.http().get('/api/v1/auth/sessions').set(admin.auth).expect(200)).body
			.result as Array<{ id: string; user: { email: string } }>

		expect(listed.filter(row => row.user.email === account.user.email)).toHaveLength(2)

		await logout(account.auth)

		await me(account.auth).expect(401)
		await me(second.auth).expect(200)
	})

	it('lets the same account sign out and sign in again at once', async () => {
		const account = await createUser(t.prisma, UserRole.EDITOR)

		await logout(account.auth)
		const next = await signIn(account.user.email)

		await me(next.auth).expect(200)
		await me(account.auth).expect(401)
	})

	describe('every guarded route needs the id of a live session of the token owner', () => {
		it.each([
			['no id', () => ({})],
			['an id that is not a UUID', () => ({ 'X-Session-Id': "1' OR '1'='1" })],
			['an id with no session', () => ({ 'X-Session-Id': '3f0c6d7e-2a41-4c1c-9d8e-5b2f7a9c1e10' })],
		])('refuses %s with the one sentence and writes nothing', async (_, extra) => {
			const account = await createUser(t.prisma, UserRole.EDITOR)

			await refusedWith({ Authorization: account.auth.Authorization, ...extra() })
		})

		it('refuses the id of another account, even when it is warm in the cache', async () => {
			const mine = await createUser(t.prisma, UserRole.EDITOR)
			const theirs = await createUser(t.prisma, UserRole.EDITOR)

			// Their own request warms the cache entry for their id.
			await me(theirs.auth).expect(200)

			await refusedWith(authHeaders(mine.token, theirs.sessionId))
			await me(theirs.auth).expect(200)
		})

		it('still needs a token that Firebase accepts', async () => {
			const account = await createUser(t.prisma, UserRole.EDITOR)

			await me({ 'X-Session-Id': account.sessionId ?? '' }).expect(401)
		})
	})

	describe('login takes only a recent sign in', () => {
		it('refuses an old sign in and writes nothing, so an ended device cannot start over', async () => {
			const account = await createUser(t.prisma, UserRole.EDITOR)
			await logout(account.auth)
			const before = await writes()

			// Only the server's clock moves, as the token itself is still valid for the hour.
			vi.useFakeTimers({ toFake: ['Date'] })
			vi.setSystemTime(Date.now() + 6 * 60_000)

			const refreshed = await refreshIdToken(account.refreshToken)
			const res = await t
				.http()
				.post('/api/v1/auth/login')
				.set(authHeaders(refreshed ?? account.token))
				.expect(401)

			expect(JSON.stringify(res.body)).toContain('Your sign in is too old. Please sign in again.')
			expect(await writes()).toEqual(before)
		})

		it('accepts a sign in just under the limit', async () => {
			const account = await createUser(t.prisma, UserRole.EDITOR)

			vi.useFakeTimers({ toFake: ['Date'] })
			vi.setSystemTime(Date.now() + 4 * 60_000)

			await startSession(account.token)
		})
	})

	describe('a session continues when Firebase renews the token', () => {
		it('keeps the id, moves expiry forward and does not refuse an idle session', async () => {
			const account = await createUser(t.prisma, UserRole.EDITOR)
			const [before] = await rows(account.user.id)
			await t.prisma.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })

			const token = await refreshIdToken(account.refreshToken)
			if (!token) throw new Error('The emulator refused to refresh the token')

			await me(authHeaders(token, account.sessionId)).expect(200)

			const sessions = await rows(account.user.id)
			expect(sessions).toHaveLength(1)
			expect(sessions[0]?.id).toBe(account.sessionId)
			expect(sessions[0]?.issuedAt).toEqual(before?.issuedAt)
			expect(sessions[0]?.ipAddress).toEqual(before?.ipAddress)
			expect(sessions[0]?.expiresAt.getTime()).toBeGreaterThan(Date.now())
		})

		it('never moves expiry back', async () => {
			const account = await createUser(t.prisma, UserRole.EDITOR)
			const later = new Date(Date.now() + 10 * 3_600_000)
			await t.prisma.session.updateMany({ data: { expiresAt: later } })

			await me(account.auth).expect(200)

			expect((await rows(account.user.id))[0]?.expiresAt).toEqual(later)
		})

		it('ends the session for a renewed token too', async () => {
			const account = await createUser(t.prisma, UserRole.EDITOR)
			const token = await refreshIdToken(account.refreshToken)
			if (!token) throw new Error('The emulator refused to refresh the token')

			await logout(authHeaders(token, account.sessionId))

			await me(authHeaders(token, account.sessionId)).expect(401)
			await me(account.auth).expect(401)
			expect((await rows(account.user.id)).map(row => row.revoked)).toEqual([true])
		})
	})

	it('ends only the device that signs out', async () => {
		const { account, second } = await onTwoDevices()

		await logout(account.auth)

		await me(account.auth).expect(401)
		await me(second.auth).expect(200)
		expect((await rows(account.user.id)).map(row => row.revoked)).toEqual([true, false])
	})

	it('ends only the session an admin revokes, so a newer sign in is not affected', async () => {
		const { account, second } = await onTwoDevices()
		const admin = await createUser(t.prisma, UserRole.ADMIN)

		await t.http().delete(`/api/v1/auth/sessions/${account.sessionId}`).set(admin.auth).expect(204)

		await me(account.auth).expect(401)
		await me(second.auth).expect(200)
	})

	it.each([
		['suspending the account', { status: 'SUSPENDED' }],
		['an admin changing the password', { password: 'another-pass-1' }],
	])('%s ends every device', async (_, change) => {
		const { account, second } = await onTwoDevices()
		const admin = await createUser(t.prisma, UserRole.ADMIN)
		await aMomentLater()

		await t
			.http()
			.patch(`/api/v1/users/${account.user.id}`)
			.set(admin.auth)
			.send(change)
			.expect(200)

		expect((await rows(account.user.id)).map(row => [row.revoked, row.revokedBy])).toEqual([
			[true, admin.user.id],
			[true, admin.user.id],
		])
		await me(account.auth).expect(401)
		await me(second.auth).expect(401)
	})
})
