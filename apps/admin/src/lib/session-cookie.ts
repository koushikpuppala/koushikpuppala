import { SESSION_COOKIE, SESSION_COOKIE_MAX_AGE } from 'constants/session'

export const readSessionId = (): string | null => {
	if (typeof document === 'undefined') return null

	const prefix = `${SESSION_COOKIE}=`
	const entry = document.cookie.split('; ').find(part => part.startsWith(prefix))

	return entry ? decodeURIComponent(entry.slice(prefix.length)) : null
}

export const writeSessionId = (sessionId: string): void => {
	const secure = window.location.protocol === 'https:' ? '; Secure' : ''

	// SameSite=Strict keeps the id off cross site requests; the API never reads cookies, only the header.
	// biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not available in every supported browser.
	document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(sessionId)}; Path=/; SameSite=Strict; Max-Age=${SESSION_COOKIE_MAX_AGE}${secure}`
}

export const clearSessionId = (): void => {
	// biome-ignore lint/suspicious/noDocumentCookie: the Cookie Store API is not available in every supported browser.
	document.cookie = `${SESSION_COOKIE}=; Path=/; SameSite=Strict; Max-Age=0`
}
