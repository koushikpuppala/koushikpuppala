import { redact, redactString } from './redact'
import { describe, expect, it } from 'vitest'

describe('redact', () => {
	it('hides credentials at any depth', () => {
		const result = redact({
			headers: { authorization: 'Bearer abc', accept: 'application/json' },
			body: { email: 'a@b.c', password: 'hunter2', nested: { refreshToken: 't' } },
			FIREBASE_PRIVATE_KEY: 'pem',
		})

		expect(result).toEqual({
			headers: { authorization: '[Redacted]', accept: 'application/json' },
			body: { email: 'a@b.c', password: '[Redacted]', nested: { refreshToken: '[Redacted]' } },
			FIREBASE_PRIVATE_KEY: '[Redacted]',
		})
	})

	it('keeps ordinary values and arrays', () => {
		expect(redact({ requestId: 'r1', ids: [1, 2], status: 401 })).toEqual({
			requestId: 'r1',
			ids: [1, 2],
			status: 401,
		})
	})

	it('survives circular references', () => {
		const value: Record<string, unknown> = { name: 'loop' }
		value.self = value

		expect(redact(value)).toEqual({ name: 'loop', self: '[Truncated]' })
	})

	it('cleans credentials out of free text', () => {
		// Joined at runtime so secret scanners do not flag a fake token as a leak.
		const jwt = ['eyJhbGciOiJSUzI1NiJ9', 'eyJzdWIiOiIxMjM0NSJ9', 'c2lnbmF0dXJl'].join('.')

		expect(redactString(`sent Bearer abc.def-ghi to the API`)).toBe(
			'sent Bearer [Redacted] to the API',
		)
		expect(redactString(`token ${jwt} was refused`)).toBe('token [Redacted] was refused')
		expect(redactString('GET /x?search=nest&access_token=abc123#top')).toBe(
			'GET /x?search=nest&access_token=[Redacted]#top',
		)
	})

	it('cleans the text inside metadata and errors', () => {
		const error = new Error('request failed: Bearer abc123')

		expect(redact({ note: 'Bearer abc123', error })).toMatchObject({
			note: 'Bearer [Redacted]',
			error: { name: 'Error', message: 'request failed: Bearer [Redacted]' },
		})
		expect(JSON.stringify(redact({ error }))).not.toContain('abc123')
	})

	it('hides API keys and signatures by name', () => {
		expect(redact({ 'x-api-key': 'k', signature: 's' })).toEqual({
			'x-api-key': '[Redacted]',
			signature: '[Redacted]',
		})
	})
})
