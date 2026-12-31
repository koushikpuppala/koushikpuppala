import { afterEach, describe, expect, it } from 'vitest'
import { perMinute } from './throttle'

describe('perMinute', () => {
	afterEach(() => {
		delete process.env.TEST_LIMIT
	})

	it('uses the fallback when the setting is missing or not a whole number above zero', () => {
		const limit = perMinute('TEST_LIMIT', 20)

		expect(limit()).toBe(20)
		for (const value of ['', 'abc', '0', '-3', '2.5']) {
			process.env.TEST_LIMIT = value
			expect(limit()).toBe(20)
		}
	})

	it('reads the setting on every request, so it can change without a rebuild', () => {
		const limit = perMinute('TEST_LIMIT', 20)

		process.env.TEST_LIMIT = '3'
		expect(limit()).toBe(3)
		process.env.TEST_LIMIT = '7'
		expect(limit()).toBe(7)
	})
})
