import type { ExecutionContext } from '@nestjs/common'

import { Reflector } from '@nestjs/core'
import { describe, expect, it, vi } from 'vitest'
import { FirebaseAuthGuard } from './firebase-auth.guard'
import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common'
import { ALLOW_UNREGISTERED_USER_KEY } from 'common/decorators/allow-unregistered-user.decorator'

const context = {
	getHandler: () => () => undefined,
	getClass: () => class {},
	switchToHttp: () => ({
		getRequest: () => ({ headers: { authorization: 'Bearer token' } }),
	}),
} as unknown as ExecutionContext

const guardFailingWith = (code: string) =>
	new FirebaseAuthGuard(
		new Reflector(),
		{
			verifyIdToken: async () => {
				throw Object.assign(new Error(code), { code })
			},
		} as never,
		{} as never,
		{} as never,
		{} as never,
	)

describe('FirebaseAuthGuard when Firebase fails', () => {
	it.each(['app/network-error', 'app/network-timeout', 'auth/internal-error'])(
		'answers 503 for %s, so the studio does not sign the person out',
		async code => {
			await expect(guardFailingWith(code).canActivate(context)).rejects.toBeInstanceOf(
				ServiceUnavailableException,
			)
		},
	)

	it('answers 401 for a refused token', async () => {
		await expect(
			guardFailingWith('auth/id-token-expired').canActivate(context),
		).rejects.toBeInstanceOf(UnauthorizedException)
	})
})

const UID = 'firebase-uid'
const SESSION_ID = '3f0c6d7e-2a41-4c1c-9d8e-5b2f7a9c1e10'

const request = (headers: Record<string, string>) => ({
	requestId: 'req-1',
	headers: { authorization: 'Bearer token', ...headers },
})

const contextFor = (req: unknown): ExecutionContext =>
	({
		getHandler: () => () => undefined,
		getClass: () => class {},
		switchToHttp: () => ({ getRequest: () => req }),
	}) as unknown as ExecutionContext

const build = ({
	entry = { firebaseUid: UID, revoked: false } as { firebaseUid: string; revoked: boolean } | null,
	unregistered = false,
} = {}) => {
	const sessionService = {
		getSessionEntry: vi.fn(async () => entry),
		keepSessionCurrent: vi.fn(async () => undefined),
	}
	const accounts = {
		findByFirebaseUid: vi.fn(async () => ({
			id: 'user-1',
			email: 'a@example.test',
			status: 'ACTIVE',
			firebaseUid: UID,
		})),
	}
	const reflector = {
		getAllAndOverride: (key: string) => unregistered && key === ALLOW_UNREGISTERED_USER_KEY,
	}
	const logger = { warn: vi.fn() }

	const guard = new FirebaseAuthGuard(
		reflector as never,
		{
			verifyIdToken: async () => ({
				uid: UID,
				email: 'a@example.test',
				email_verified: true,
				firebase: { sign_in_provider: 'password' },
			}),
		} as never,
		accounts as never,
		sessionService as never,
		logger as never,
	)

	return { guard, sessionService, accounts, logger }
}

const SENTENCE = 'Session has been revoked or expired.'

describe('FirebaseAuthGuard session id', () => {
	it.each([
		['is missing', {}],
		['is not a UUID', { 'x-session-id': "1' OR '1'='1" }],
	])('refuses an id that %s without asking the database', async (_, headers) => {
		const { guard, sessionService, logger } = build()

		await expect(guard.canActivate(contextFor(request(headers)))).rejects.toThrow(SENTENCE)

		expect(sessionService.getSessionEntry).not.toHaveBeenCalled()
		expect(logger.warn).toHaveBeenCalledOnce()
	})

	it.each([
		['has no session', null],
		['belongs to another account', { firebaseUid: 'someone-else', revoked: false }],
		['has ended', { firebaseUid: UID, revoked: true }],
	])('refuses an id that %s with the same sentence', async (_, entry) => {
		const { guard, accounts, sessionService } = build({ entry })

		await expect(
			guard.canActivate(contextFor(request({ 'x-session-id': SESSION_ID }))),
		).rejects.toThrow(SENTENCE)

		expect(accounts.findByFirebaseUid).not.toHaveBeenCalled()
		expect(sessionService.keepSessionCurrent).not.toHaveBeenCalled()
	})

	it('serves a live session of the token owner and follows it by id', async () => {
		const { guard, sessionService } = build()
		const req = request({ 'x-session-id': SESSION_ID })

		await expect(guard.canActivate(contextFor(req))).resolves.toBe(true)

		expect(req).toMatchObject({ sessionId: SESSION_ID })
		expect(sessionService.keepSessionCurrent).toHaveBeenCalledWith(SESSION_ID, expect.anything())
	})

	it('needs no session id on the route that creates it, and ignores one that arrives', async () => {
		const { guard, sessionService } = build({ unregistered: true })

		await expect(guard.canActivate(contextFor(request({ 'x-session-id': 'stale' })))).resolves.toBe(
			true,
		)

		expect(sessionService.getSessionEntry).not.toHaveBeenCalled()
	})
})
