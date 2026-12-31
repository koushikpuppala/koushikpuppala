import { parseTrustProxy } from './trust-proxy'
import { describe, expect, it } from 'vitest'

describe('parseTrustProxy', () => {
	it('reads a hop count, false and a subnet list', () => {
		expect(parseTrustProxy('1')).toBe(1)
		expect(parseTrustProxy('false')).toBe(false)
		expect(parseTrustProxy(' loopback, uniquelocal ')).toBe('loopback, uniquelocal')
	})

	it('refuses to trust every hop', () => {
		expect(() => parseTrustProxy('true')).toThrow(/TRUST_PROXY=true/)
	})
})
