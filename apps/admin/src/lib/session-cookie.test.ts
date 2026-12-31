import { SESSION_COOKIE } from 'constants/session'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearSessionId, readSessionId, writeSessionId } from 'lib/session-cookie'

describe('session cookie', () => {
	afterEach(() => {
		clearSessionId()
		vi.restoreAllMocks()
	})

	it('writes, reads and clears the id', () => {
		expect(readSessionId()).toBeNull()

		writeSessionId('abc-123')
		expect(readSessionId()).toBe('abc-123')

		writeSessionId('def-456')
		expect(readSessionId()).toBe('def-456')

		clearSessionId()
		expect(readSessionId()).toBeNull()
	})

	it('sets the attributes the spec fixes, and Secure only on https', () => {
		const writes: string[] = []
		const descriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie')
		vi.spyOn(document, 'cookie', 'set').mockImplementation(value => {
			writes.push(value)
			descriptor?.set?.call(document, value)
		})

		writeSessionId('abc')

		expect(writes[0]).toBe(
			`${SESSION_COOKIE}=abc; Path=/; SameSite=Strict; Max-Age=${400 * 24 * 60 * 60}`,
		)

		vi.spyOn(window, 'location', 'get').mockReturnValue({ protocol: 'https:' } as Location)
		writeSessionId('abc')

		expect(writes[1]).toMatch(/; Secure$/)
	})
})
