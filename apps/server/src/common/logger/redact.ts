import type { Serializable } from 'types/server'

const REDACTED = '[Redacted]'
const TRUNCATED = '[Truncated]'
const DEFAULT_MAX_DEPTH = 6

// Field names whose value is a credential, whatever it holds.
const SENSITIVE_KEY =
	/authorization|pass(word|wd|phrase)|secret|token|cookie|private.?key|api.?key|credential|signature/i

const BEARER = /\bBearer\s+[\w.~+/-]+=*/gi
const JWT = /\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]*/g
const SENSITIVE_PARAM =
	/([?&#](?:[\w-]*(?:token|secret|key|password|signature|code)[\w-]*)=)[^&#\s"']+/gi

export const redactString = (value: string): string =>
	value
		.replace(BEARER, `Bearer ${REDACTED}`)
		.replace(JWT, REDACTED)
		.replace(SENSITIVE_PARAM, `$1${REDACTED}`)

const walk = (value: unknown, maxDepth: number, depth: number, seen: WeakSet<object>): unknown => {
	if (typeof value === 'string') return redactString(value)

	if (value === null || typeof value !== 'object') return value

	if (depth > maxDepth || seen.has(value)) return TRUNCATED

	if (value instanceof Date || Buffer.isBuffer(value)) return value

	seen.add(value)

	if (value instanceof Error)
		return {
			name: value.name,
			message: redactString(value.message),
			...(value.stack && { stack: redactString(value.stack) }),
		}

	if (Array.isArray(value)) return value.map(item => walk(item, maxDepth, depth + 1, seen))

	const { toJSON } = value as Serializable

	if (typeof toJSON === 'function') return walk(toJSON.call(value), maxDepth, depth + 1, seen)

	return Object.fromEntries(
		Object.entries(value).map(([key, entry]) => [
			key,
			SENSITIVE_KEY.test(key) ? REDACTED : walk(entry, maxDepth, depth + 1, seen),
		]),
	)
}

// A copy that is safe to log or send to an error tracker: sensitive fields are masked, text is
// cleaned and depth is capped.
export const redact = (value: unknown, maxDepth = DEFAULT_MAX_DEPTH): unknown =>
	walk(value, maxDepth, 0, new WeakSet<object>())
