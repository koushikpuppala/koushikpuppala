// Only ever compared against, to tell this site's own paths from addresses elsewhere.
const HERE = 'http://here.invalid'

// Where to go after signing in: the page that was asked for, only when it is one of this site's own.
export const destinationFrom = (search: string): string => {
	const next = new URLSearchParams(search).get('next') ?? ''

	if (!next.startsWith('/')) return '/'

	const url = new URL(next, HERE)

	// "//host", "/\host" and their disguises all name another site once a browser reads them.
	if (url.origin !== HERE || url.pathname.startsWith('//') || url.pathname === '/login') return '/'

	return `${url.pathname}${url.search}${url.hash}`
}

export const loginPath = (pathname: string, search: string): string => {
	const asked = `${pathname}${search}`

	return asked === '/' ? '/login' : `/login?${new URLSearchParams({ next: asked })}`
}
