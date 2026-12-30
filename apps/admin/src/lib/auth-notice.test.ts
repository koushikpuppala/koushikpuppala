import { describe, expect, it } from 'vitest'
import {
	describeAuthFailure,
	describeSessionEnded,
	describeSessionFailure,
	requestError,
	usableSentence,
} from 'lib/auth-notice'

const firebase = (code: string) => Object.assign(new Error(`Firebase: Error (${code}).`), { code })

describe('describeAuthFailure', () => {
	it.each([
		'auth/invalid-credential',
		'auth/wrong-password',
		'auth/user-not-found',
		'auth/invalid-email',
	])('says the same thing for %s so an account is never confirmed', code => {
		expect(describeAuthFailure(firebase(code))).toEqual({
			kind: 'refused',
			title: 'Incorrect email or password.',
		})
	})

	it('names too many attempts', () => {
		expect(describeAuthFailure(firebase('auth/too-many-requests'))).toMatchObject({
			kind: 'refused',
			title: 'Too many attempts. Wait a few minutes, then try again.',
		})
	})

	it('names a blocked Google window', () => {
		expect(describeAuthFailure(firebase('auth/popup-blocked'))).toMatchObject({
			kind: 'refused',
			title: expect.stringContaining('blocked the Google window'),
		})
	})

	it.each(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])(
		'shows nothing when the Google window is closed (%s)',
		code => {
			expect(describeAuthFailure(firebase(code))).toBeNull()
		},
	)

	it.each(['auth/network-request-failed', 'auth/internal-error', 'auth/timeout'])(
		'treats %s as the service being unavailable',
		code => {
			expect(describeAuthFailure(firebase(code))).toMatchObject({ kind: 'unavailable' })
		},
	)

	it('names a disabled Firebase account as inactive', () => {
		expect(describeAuthFailure(firebase('auth/user-disabled'))).toMatchObject({
			kind: 'refused',
			title: 'Your account is inactive. Ask the site owner to activate it.',
		})
	})

	it.each(['auth/operation-not-allowed', 'auth/unauthorized-domain', 'auth/quota-exceeded'])(
		'leaves %s unmapped on purpose',
		code => {
			expect(describeAuthFailure(firebase(code))).toEqual({
				kind: 'refused',
				title: 'Sign in failed. Please try again.',
			})
		},
	)

	it('treats a 500 or higher from the API as unavailable', () => {
		expect(describeAuthFailure(requestError('boom', 500))).toMatchObject({ kind: 'unavailable' })
		expect(describeAuthFailure(requestError('Network error', 503))).toMatchObject({
			kind: 'unavailable',
		})
	})

	it('shows too many attempts for an API 429 and no access for a 403', () => {
		expect(describeAuthFailure(requestError('Too Many Requests', 429))).toMatchObject({
			title: 'Too many attempts. Wait a few minutes, then try again.',
		})
		expect(describeAuthFailure(requestError('anything', 403))).toEqual({
			kind: 'refused',
			title: 'Your account does not have access to Folio Desk.',
			detail: 'Ask the site owner to give you a role.',
		})
	})

	it('names the inactive account from the server sentence', () => {
		expect(describeAuthFailure(requestError('Your account is inactive.', 401))).toMatchObject({
			title: 'Your account is inactive. Ask the site owner to activate it.',
		})
	})

	it('shows no API sentence for another refusal', () => {
		expect(describeAuthFailure(requestError('Email address is not verified.', 401))).toEqual({
			kind: 'refused',
			title: 'Sign in failed. Please try again.',
		})
	})

	it.each([
		['the adminFetch fallback', 'HTTP 401: Unauthorized'],
		['a Nest default', 'Unauthorized'],
		['another Nest default', 'Forbidden resource'],
		['an empty message', ''],
	])('never shows %s', (_name, message) => {
		expect(describeAuthFailure(requestError(message, 401))).toEqual({
			kind: 'refused',
			title: 'Sign in failed. Please try again.',
		})
	})

	it('drops an array message instead of showing it', () => {
		expect(describeAuthFailure(requestError(['email must be an email'] as never, 400))).toEqual({
			kind: 'refused',
			title: 'Sign in failed. Please try again.',
		})
	})

	it('gives anything unknown the generic sentence', () => {
		expect(describeAuthFailure(new Error('kaboom'))).toEqual({
			kind: 'refused',
			title: 'Sign in failed. Please try again.',
		})
		expect(describeAuthFailure('text')).toMatchObject({ title: 'Sign in failed. Please try again.' })
	})
})

describe('describeSessionFailure', () => {
	it('turns a 401 from the session check into the ended notice with the API reason', () => {
		expect(
			describeSessionFailure(requestError('Session has been revoked or expired.', 401)),
		).toEqual({
			kind: 'ended',
			title: 'You were signed out.',
			detail: 'Session has been revoked or expired.',
		})
	})

	it('falls back to the plain reason when the API sent only framework text', () => {
		expect(describeSessionFailure(requestError('Unauthorized', 401))).toMatchObject({
			kind: 'ended',
			detail: 'Your session expired or was ended.',
		})
	})

	it('treats anything else like a sign in failure', () => {
		expect(describeSessionFailure(requestError('x', 503))).toMatchObject({ kind: 'unavailable' })
		expect(describeSessionFailure(requestError('x', 403))).toMatchObject({ kind: 'refused' })
	})
})

describe('describeSessionEnded', () => {
	it('uses the plain reason when the API sent none', () => {
		expect(describeSessionEnded(null).detail).toBe('Your session expired or was ended.')
	})
})

describe('usableSentence', () => {
	it('keeps a sentence someone wrote and drops framework text', () => {
		expect(usableSentence('Session has been revoked or expired.')).toBe(
			'Session has been revoked or expired.',
		)
		expect(usableSentence('Too Many Requests')).toBeNull()
		expect(usableSentence(undefined)).toBeNull()
	})
})
