import { describe, expect, it } from 'vitest'

import { containsPattern } from './like.util'

describe('containsPattern', () => {
	it('wraps plain text in wildcards', () => {
		expect(containsPattern('github')).toBe('%github%')
	})

	it('escapes the characters LIKE treats as wildcards', () => {
		expect(containsPattern('50%')).toBe('%50\\%%')
		expect(containsPattern('a_b')).toBe('%a\\_b%')
		expect(containsPattern('a\\b')).toBe('%a\\\\b%')
	})
})
