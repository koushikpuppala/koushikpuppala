import '@testing-library/jest-dom/vitest'
import { server } from './msw'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, vi } from 'vitest'

// Views that guard unsaved changes need a router even when a test does not navigate.
vi.mock('next/navigation', () => ({
	useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
	usePathname: () => '/',
	useSearchParams: () => new URLSearchParams(),
	useParams: () => ({}),
}))

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
	cleanup()
	server.resetHandlers()
})
afterAll(() => server.close())

Element.prototype.scrollIntoView ??= () => undefined

globalThis.ResizeObserver ??= class {
	observe() {}
	unobserve() {}
	disconnect() {}
}

const mediaQueries = new Map<string, boolean>()

window.matchMedia = (query: string) =>
	({
		matches: mediaQueries.get(query) ?? false,
		media: query,
		onchange: null,
		addEventListener: () => undefined,
		removeEventListener: () => undefined,
		addListener: () => undefined,
		removeListener: () => undefined,
		dispatchEvent: () => false,
	}) as MediaQueryList

Object.assign(globalThis, {
	setMediaQuery: (query: string, matches: boolean) => mediaQueries.set(query, matches),
})
