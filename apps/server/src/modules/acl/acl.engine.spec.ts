import type { AclRuleInput } from 'types/server'

import { describe, expect, it } from 'vitest'
import { compileRule, decide, normalizeIp, ruleError } from './acl.engine'

let counter = 0

const nextId = (): string => {
	counter += 1

	return `rule-${counter}`
}

const rule = (overrides: Partial<AclRuleInput>) =>
	compileRule({
		id: nextId(),
		type: 'IP',
		value: '203.0.113.9',
		action: 'BLOCK',
		pathPattern: null,
		priority: 0,
		exceptIps: [],
		...overrides,
	})

const request = (overrides: Partial<{ ip: string; userAgent: string; path: string }> = {}) => ({
	ip: '198.51.100.4',
	userAgent: 'Mozilla/5.0',
	path: '/api/v1/socials/visible',
	...overrides,
})

describe('normalizeIp', () => {
	it('unwraps an IPv4 address carried in an IPv6 one and trims spaces', () => {
		expect(normalizeIp('::ffff:192.168.1.1')).toBe('192.168.1.1')
		expect(normalizeIp(' 10.0.0.1 ')).toBe('10.0.0.1')
		expect(normalizeIp('2001:db8::1')).toBe('2001:db8::1')
	})
})

describe('decide', () => {
	it('allows a request that matches no rule', () => {
		expect(decide([rule({})], request())).toBe('allow')
	})

	it('blocks an exact address, also when it arrives mapped into IPv6', () => {
		const rules = [rule({ value: '203.0.113.9' })]

		expect(decide(rules, request({ ip: '203.0.113.9' }))).toBe('block')
		expect(decide(rules, request({ ip: '::ffff:203.0.113.9' }))).toBe('block')
	})

	it('blocks inside a CIDR block, for IPv4 and IPv6', () => {
		const rules = [
			rule({ type: 'CIDR', value: '203.0.113.0/24' }),
			rule({ type: 'CIDR', value: '2001:db8::/32' }),
		]

		expect(decide(rules, request({ ip: '203.0.113.200' }))).toBe('block')
		expect(decide(rules, request({ ip: '203.0.114.1' }))).toBe('allow')
		expect(decide(rules, request({ ip: '2001:db8:abcd::1' }))).toBe('block')
		expect(decide(rules, request({ ip: '2001:db9::1' }))).toBe('allow')
	})

	it('matches a user agent as a case-insensitive substring, with * as a wildcard', () => {
		const rules = [rule({ type: 'USER_AGENT', value: 'BadBot' })]

		expect(decide(rules, request({ userAgent: 'Mozilla badbot/2.1' }))).toBe('block')
		expect(decide(rules, request({ userAgent: 'Mozilla/5.0' }))).toBe('allow')

		const wild = [rule({ type: 'USER_AGENT', value: 'python*requests' })]

		expect(decide(wild, request({ userAgent: 'python-requests' }))).toBe('block')
	})

	it('treats regular expression characters in a user agent pattern as plain text', () => {
		const rules = [rule({ type: 'USER_AGENT', value: '(a+)+$' })]

		expect(decide(rules, request({ userAgent: 'aaaa' }))).toBe('allow')
		expect(decide(rules, request({ userAgent: 'x (a+)+$ y' }))).toBe('block')
	})

	it('stays fast on a long user agent against a wildcard pattern', () => {
		const rules = [rule({ type: 'USER_AGENT', value: '*a*a*a*b' })]
		const started = performance.now()

		decide(rules, request({ userAgent: 'a'.repeat(100_000) }))

		expect(performance.now() - started).toBeLessThan(100)
	})

	it('limits a rule to the paths its pattern covers', () => {
		const rules = [rule({ pathPattern: '/api/v1/contacts*', value: '198.51.100.4' })]

		expect(decide(rules, request({ path: '/api/v1/contacts' }))).toBe('block')
		expect(decide(rules, request({ path: '/api/v1/socials/visible' }))).toBe('allow')
	})

	it('does not apply a rule to an address listed as an exception', () => {
		const rules = [
			rule({
				type: 'CIDR',
				value: '198.51.100.0/24',
				exceptIps: ['198.51.100.4', '198.51.100.64/26'],
			}),
		]

		expect(decide(rules, request({ ip: '198.51.100.4' }))).toBe('allow')
		expect(decide(rules, request({ ip: '198.51.100.70' }))).toBe('allow')
		expect(decide(rules, request({ ip: '198.51.100.5' }))).toBe('block')
	})

	it('lets an allow rule win only at or above the priority of the strongest block', () => {
		const block = rule({ type: 'CIDR', value: '198.51.100.0/24', priority: 10 })

		const weakAllow = rule({ action: 'ALLOW', value: '198.51.100.4', priority: 5 })
		const equalAllow = rule({ action: 'ALLOW', value: '198.51.100.4', priority: 10 })

		expect(decide([block, weakAllow], request())).toBe('block')
		expect(decide([block, equalAllow], request())).toBe('allow')
	})

	it('lets an address decision settle the request before user agent rules are read', () => {
		const agentBlock = rule({ type: 'USER_AGENT', value: 'bot' })
		const allowOne = rule({ action: 'ALLOW', value: '198.51.100.4' })

		// An allow with no block beside it decides nothing, so the user agent tier still applies.
		expect(decide([allowOne, agentBlock], request({ userAgent: 'a bot' }))).toBe('block')

		const addressBlock = rule({ type: 'CIDR', value: '198.51.100.0/24' })

		// Once the address tier holds a block, its allow settles the request for that address.
		expect(decide([addressBlock, allowOne, agentBlock], request({ userAgent: 'a bot' }))).toBe(
			'allow',
		)
		expect(decide([addressBlock, allowOne, agentBlock], request({ ip: '198.51.100.5' }))).toBe(
			'block',
		)
	})

	it('follows the default posture when nothing matches', () => {
		expect(decide([], request(), 'block')).toBe('block')
	})

	it('treats a malformed stored address as matching nothing', () => {
		const rules = [rule({ type: 'CIDR', value: 'not-a-cidr' }), rule({ value: 'abc' })]

		expect(decide(rules, request({ ip: 'garbage' }))).toBe('allow')
		expect(decide(rules, request())).toBe('allow')
	})
})

describe('ruleError', () => {
	const valid: AclRuleInput = {
		type: 'CIDR',
		value: '203.0.113.0/24',
		action: 'BLOCK',
		pathPattern: '/api/*',
		priority: 0,
		exceptIps: ['198.51.100.1'],
	}

	it('accepts a valid rule', () => {
		expect(ruleError(valid)).toBeNull()
	})

	const invalid: Partial<AclRuleInput>[] = [
		{ type: 'IP', value: '999.1.1.1' },
		{ type: 'IP', value: '203.0.113.0/24' },
		{ type: 'CIDR', value: '203.0.113.0/33' },
		{ type: 'CIDR', value: '203.0.113.0' },
		{ type: 'CIDR', value: '2001:db8::/129' },
		{ type: 'USER_AGENT', value: '   ' },
		{ type: 'USER_AGENT', value: '*a*b*c*d' },
		{ pathPattern: 'api/*' },
		{ pathPattern: `/${'a'.repeat(250)}` },
		{ exceptIps: ['not-an-ip'] },
		{ exceptIps: Array.from({ length: 51 }, () => '198.51.100.1') },
	]

	it.each(invalid)('refuses %j', overrides => {
		expect(ruleError({ ...valid, ...overrides })).toEqual(expect.any(String))
	})
})
