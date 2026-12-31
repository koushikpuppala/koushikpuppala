import { UserRole } from '@repo/prisma'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { TEST_ENV } from './env'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

// A file of its own: the counters live as long as the app, so other tests would use up the limit.
describe('rate limits (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.prisma))
	afterEach(() => {
		process.env.THROTTLE_LOGIN_LIMIT = TEST_ENV.THROTTLE_LOGIN_LIMIT
	})

	it('limits user changes harder than the rest of the API', async () => {
		const { auth, user } = await createUser(t.prisma, UserRole.ADMIN)
		const change = () =>
			t.http().patch(`/api/v1/users/${user.id}`).set(auth).send({ fullName: 'Same Name' })

		for (let attempt = 0; attempt < 10; attempt++) await change().expect(200)

		await change().expect(429)
	})

	// Last, because a tripped limit blocks the address for the rest of the minute, even if it is raised.
	it('slows repeated logins from one address down with a 429', async () => {
		process.env.THROTTLE_LOGIN_LIMIT = '20'
		const { auth } = await createUser(t.prisma, UserRole.EDITOR)

		// The sign ins the helper already made count against the 20 a minute, so the limit is reached
		// before 20 more, and without a limit all 25 would pass.
		let accepted = 0

		for (; accepted < 25; accepted++) {
			const res = await t.http().post('/api/v1/auth/login').set(auth)

			if (res.status === 429) break

			expect(res.status).toBe(201)
		}

		expect(accepted).toBeGreaterThan(0)
		expect(accepted).toBeLessThan(20)
	})
})
