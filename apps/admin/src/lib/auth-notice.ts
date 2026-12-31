import type { AuthNotice, AuthRequestError } from 'types/auth'

const WRONG_CREDENTIALS = new Set([
	'auth/invalid-credential',
	'auth/wrong-password',
	'auth/user-not-found',
	'auth/invalid-email',
])

const CANCELLED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

const UNREACHABLE = new Set(['auth/network-request-failed', 'auth/internal-error', 'auth/timeout'])

// Phrases Nest and the throttler send when no one wrote a sentence for the person.
const FRAMEWORK_PHRASES = new Set([
	'unauthorized',
	'forbidden',
	'forbidden resource',
	'too many requests',
	'bad request',
])

const NO_ACCESS: AuthNotice = {
	kind: 'refused',
	title: 'Your account does not have access to Folio Desk.',
	detail: 'Ask the site owner to give you a role.',
}

const GENERIC: AuthNotice = { kind: 'refused', title: 'Sign in failed. Please try again.' }

const UNAVAILABLE: AuthNotice = {
	kind: 'unavailable',
	title: 'Sign in cannot be checked right now. Please try again.',
}

const TOO_MANY: AuthNotice = {
	kind: 'refused',
	title: 'Too many attempts. Wait a few minutes, then try again.',
}

const INACTIVE: AuthNotice = {
	kind: 'refused',
	title: 'Your account is inactive. Ask the site owner to activate it.',
}

const SESSION_ENDED = 'Your session expired or was ended.'

export const WRONG_CREDENTIALS_TITLE = 'Incorrect email or password.'

// A server sentence is shown only when someone wrote it for a person: adminFetch's "HTTP 401: …"
// fallback, framework defaults and array messages (validation) are treated as unmapped.
export const usableSentence = (message: unknown): string | null => {
	if (typeof message !== 'string') return null

	const sentence = message.trim()

	if (!sentence || /^HTTP \d{3}\b/.test(sentence)) return null

	if (FRAMEWORK_PHRASES.has(sentence.replace(/\.$/, '').toLowerCase())) return null

	return sentence
}

export const requestError = (
	message: string | null | undefined,
	statusCode?: number,
): AuthRequestError => {
	return Object.assign(new Error(typeof message === 'string' ? message : ''), { statusCode })
}

const codeOf = (error: unknown): string | null => {
	if (typeof error !== 'object' || error === null || !('code' in error)) return null

	return typeof error.code === 'string' ? error.code : null
}

const statusOf = (error: unknown): number | null => {
	if (typeof error !== 'object' || error === null || !('statusCode' in error)) return null

	return typeof error.statusCode === 'number' ? error.statusCode : null
}

const messageOf = (error: unknown): string | null =>
	error instanceof Error ? usableSentence(error.message) : null

const fromFirebase = (code: string): AuthNotice | null => {
	if (CANCELLED.has(code)) return null

	if (WRONG_CREDENTIALS.has(code))
		return { kind: 'refused', title: WRONG_CREDENTIALS_TITLE }

	if (code === 'auth/too-many-requests') return TOO_MANY

	if (code === 'auth/user-disabled') return INACTIVE

	if (code === 'auth/popup-blocked')
		return {
			kind: 'refused',
			title: 'Your browser blocked the Google window. Allow pop ups for this site and try again.',
		}

	if (UNREACHABLE.has(code)) return UNAVAILABLE

	return GENERIC
}

const fromStatus = (status: number, message: string | null): AuthNotice => {
	if (status >= 500) return UNAVAILABLE

	if (status === 429) return TOO_MANY

	if (status === 403) return NO_ACCESS

	// The server's own sentence for a disabled account; it sends no code yet (scope row 22).
	if (status === 401 && message?.startsWith('Your account is inactive')) return INACTIVE

	return GENERIC
}

// Turns anything a sign in attempt can throw into what the screen shows, or null when the person
// only closed the Google window.
export const describeAuthFailure = (error: unknown): AuthNotice | null => {
	const code = codeOf(error)

	if (code?.startsWith('auth/')) return fromFirebase(code)

	const status = statusOf(error)

	if (status !== null) return fromStatus(status, messageOf(error))

	return GENERIC
}

// A saved session checked at startup: a 401 from /auth/me means the session ended, not that a
// sign in attempt was refused.
export const describeSessionFailure = (error: unknown): AuthNotice | null => {
	if (statusOf(error) === 401) return describeSessionEnded(messageOf(error))

	return describeAuthFailure(error)
}

export const describeSessionEnded = (reason: string | null): AuthNotice => ({
	kind: 'ended',
	title: 'You were signed out.',
	detail: usableSentence(reason) ?? SESSION_ENDED,
})

export const noAccessNotice = (): AuthNotice => NO_ACCESS
