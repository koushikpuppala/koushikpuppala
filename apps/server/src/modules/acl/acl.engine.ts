import type {
	AclCompiledRule,
	AclDecision,
	AclRequest,
	AclRuleInput,
	AclStoredRule,
} from 'types/server'

import { BlockList, isIP } from 'node:net'

export const ACL_MAX_PATTERN_LENGTH = 200
export const ACL_MAX_WILDCARDS = 3
export const ACL_MAX_EXCEPTIONS = 50
// Matching runs on every request, so a client-sent header must not set how much text a pattern scans.
const MAX_USER_AGENT_LENGTH = 512

const MAPPED_IPV4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i

// `*` is the only wildcard. Matching walks the literal pieces between wildcards with `indexOf`, so it
// stays linear however many wildcards a stored pattern holds; a regular expression would backtrack.
const compileGlob = (pattern: string, anchored: boolean, ignoreCase: boolean) => {
	const parts = (ignoreCase ? pattern.toLowerCase() : pattern).split('*')

	return (input: string): boolean => {
		const text = ignoreCase ? input.toLowerCase() : input
		let pieces = parts
		let from = 0
		let to = text.length

		if (anchored) {
			const first = parts[0] ?? ''
			const last = parts[parts.length - 1] ?? ''

			if (parts.length === 1) return text === first

			if (text.length < first.length + last.length) return false

			if (!text.startsWith(first) || !text.endsWith(last)) return false

			from = first.length
			to = text.length - last.length
			pieces = parts.slice(1, -1)
		}

		for (const piece of pieces) {
			const at = text.indexOf(piece, from)

			if (at === -1 || at + piece.length > to) return false

			from = at + piece.length
		}

		return true
	}
}

const wildcardCount = (pattern: string): number => pattern.split('*').length - 1

export const normalizeIp = (raw: string): string => {
	const ip = raw.trim()

	return MAPPED_IPV4.exec(ip)?.[1] ?? ip
}

const familyOf = (ip: string): 'ipv4' | 'ipv6' | null => {
	const version = isIP(ip)

	if (version === 4) return 'ipv4'

	return version === 6 ? 'ipv6' : null
}

const parseCidr = (value: string) => {
	const [address = '', prefix = '', ...rest] = value.trim().split('/')
	const ip = normalizeIp(address)
	const family = familyOf(ip)

	if (!family || rest.length || !/^\d{1,3}$/.test(prefix)) return null

	const bits = Number(prefix)

	return bits <= (family === 'ipv4' ? 32 : 128) ? { ip, family, bits } : null
}

const addEntry = (list: BlockList, entry: string): void => {
	if (entry.includes('/')) {
		const cidr = parseCidr(entry)

		if (cidr) list.addSubnet(cidr.ip, cidr.bits, cidr.family)

		return
	}

	const ip = normalizeIp(entry)
	const family = familyOf(ip)

	if (family) list.addAddress(ip, family)
}

const listOf = (entries: string[]): BlockList => {
	const list = new BlockList()

	for (const entry of entries) addEntry(list, entry)

	return list
}

const listHas = (list: BlockList, rawIp: string): boolean => {
	const ip = normalizeIp(rawIp)
	const family = familyOf(ip)

	return family ? list.check(ip, family) : false
}

const isAddressOrCidr = (value: string): boolean =>
	value.includes('/') ? parseCidr(value) !== null : familyOf(normalizeIp(value)) !== null

const patternError = (label: string, pattern: string): string | null => {
	if (!pattern.trim()) return `${label} cannot be empty.`

	if (pattern.length > ACL_MAX_PATTERN_LENGTH)
		return `${label} cannot exceed ${ACL_MAX_PATTERN_LENGTH} characters.`

	return wildcardCount(pattern) > ACL_MAX_WILDCARDS
		? `${label} can hold at most ${ACL_MAX_WILDCARDS} wildcards (*).`
		: null
}

/** The reason a rule cannot be stored, or null when it is valid. */
export const ruleError = (rule: AclRuleInput): string | null => {
	if (rule.type === 'IP' && familyOf(normalizeIp(rule.value)) === null)
		return 'Value must be a valid IPv4 or IPv6 address.'

	if (rule.type === 'CIDR' && parseCidr(rule.value) === null)
		return 'Value must be a valid CIDR block such as 203.0.113.0/24.'

	if (rule.type === 'USER_AGENT') {
		const error = patternError('User agent pattern', rule.value)

		if (error) return error
	}

	if (rule.pathPattern) {
		if (!rule.pathPattern.startsWith('/')) return 'Path pattern must start with "/".'

		const error = patternError('Path pattern', rule.pathPattern)

		if (error) return error
	}

	if (rule.exceptIps.length > ACL_MAX_EXCEPTIONS)
		return `A rule can have at most ${ACL_MAX_EXCEPTIONS} exception addresses.`

	return rule.exceptIps.every(isAddressOrCidr)
		? null
		: 'Every exception must be an IP address or a CIDR block.'
}

export const compileRule = (rule: AclStoredRule): AclCompiledRule => {
	const pathMatches = rule.pathPattern ? compileGlob(rule.pathPattern, true, false) : null
	const exceptions = rule.exceptIps.length ? listOf(rule.exceptIps) : null
	const excepted = (ip: string): boolean => exceptions !== null && listHas(exceptions, ip)

	const base = {
		id: rule.id,
		type: rule.type,
		action: rule.action,
		priority: rule.priority,
		appliesTo: (path: string): boolean => pathMatches === null || pathMatches(path),
	}

	if (rule.type === 'USER_AGENT') {
		const agentMatches = compileGlob(rule.value.trim(), false, true)

		return { ...base, matches: ({ ip, userAgent }) => agentMatches(userAgent) && !excepted(ip) }
	}

	const addresses = listOf([rule.value])

	return { ...base, matches: ({ ip }) => listHas(addresses, ip) && !excepted(ip) }
}

// A tier is decided only when it holds a block; an allow then wins if its priority is at least that
// of the strongest block.
const resolveTier = (tier: AclCompiledRule[]): AclDecision | null => {
	const blocks = tier.filter(rule => rule.action === 'BLOCK')

	if (blocks.length === 0) return null

	const strongestBlock = Math.max(...blocks.map(rule => rule.priority))
	const overridden = tier.some(rule => rule.action === 'ALLOW' && rule.priority >= strongestBlock)

	return overridden ? 'allow' : 'block'
}

/** Address rules decide first, then user agent rules; with no match the default posture applies. */
export const decide = (
	rules: AclCompiledRule[],
	request: AclRequest,
	fallback: AclDecision = 'allow',
): AclDecision => {
	const candidate: AclRequest = {
		ip: normalizeIp(request.ip),
		userAgent: request.userAgent.slice(0, MAX_USER_AGENT_LENGTH),
		path: request.path,
	}

	const addressTier: AclCompiledRule[] = []
	const agentTier: AclCompiledRule[] = []

	for (const rule of rules) {
		if (!rule.appliesTo(candidate.path) || !rule.matches(candidate)) continue

		if (rule.type === 'USER_AGENT') agentTier.push(rule)
		else addressTier.push(rule)
	}

	return resolveTier(addressTier) ?? resolveTier(agentTier) ?? fallback
}
