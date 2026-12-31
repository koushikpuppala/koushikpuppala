import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { guardedNavigate, useLeaveGuard } from 'lib/use-leave-guard'

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }))

vi.mock('next/navigation', () => ({
	useRouter: () => router,
	usePathname: () => '/',
	useSearchParams: () => new URLSearchParams(),
	useParams: () => ({}),
}))

const mount = (dirty: boolean) =>
	renderHook(({ dirty }) => useLeaveGuard(dirty), { initialProps: { dirty } })

const pressBack = () => window.dispatchEvent(new PopStateEvent('popstate'))

let go: ReturnType<typeof vi.spyOn>

beforeEach(() => {
	router.push.mockClear()
	router.replace.mockClear()
	router.back.mockClear()
	history.pushState(null, '', '/editor')
	go = vi.spyOn(history, 'go').mockImplementation(() => undefined)
})

afterEach(() => {
	go.mockRestore()
})

describe('useLeaveGuard history', () => {
	it('adds one history entry when the form first becomes dirty and no more after that', () => {
		const before = history.length
		const { rerender } = mount(false)

		expect(history.length).toBe(before)

		rerender({ dirty: true })
		expect(history.length).toBe(before + 1)
	})

	it('asks on browser Back and keeps the form and the extra entry when the person stays', () => {
		const { result } = mount(true)
		const length = history.length

		act(() => pressBack())

		expect(result.current.confirmOpen).toBe(true)
		expect(history.length).toBe(length + 1)

		act(() => result.current.stay())

		expect(result.current.confirmOpen).toBe(false)
		expect(go).not.toHaveBeenCalled()
	})

	it('steps back over the page and its extra entry when the person leaves after Back', () => {
		const { result } = mount(true)

		act(() => pressBack())
		act(() => result.current.leave())

		expect(go).toHaveBeenCalledWith(-2)
	})

	it('does not ask on Back while the form is clean', () => {
		const { result } = mount(false)

		act(() => pressBack())

		expect(result.current.confirmOpen).toBe(false)
	})

	it('goBack on a dirty form asks, then leaves over the extra entry', () => {
		const { result } = mount(true)

		act(() => result.current.goBack('/list'))

		expect(result.current.confirmOpen).toBe(true)
		expect(go).not.toHaveBeenCalled()

		act(() => result.current.leave())

		expect(go).toHaveBeenCalledWith(-2)
	})

	it('goBack on a clean form goes back one step without asking', () => {
		const { result } = mount(false)

		act(() => result.current.goBack('/list'))

		expect(result.current.confirmOpen).toBe(false)
		expect(router.back).toHaveBeenCalledTimes(1)
	})

	it('finish gives back the extra entry first, then replaces the page with the list', () => {
		const { result } = mount(true)

		act(() => result.current.finish('/list'))

		expect(go).toHaveBeenCalledWith(-1)
		expect(router.replace).not.toHaveBeenCalled()

		act(() => pressBack())

		expect(router.replace).toHaveBeenCalledWith('/list')
	})

	it('finish on a clean form replaces the page at once', () => {
		const { result } = mount(false)

		act(() => result.current.finish('/list'))

		expect(go).not.toHaveBeenCalled()
		expect(router.replace).toHaveBeenCalledWith('/list')
	})

	it('gives back the extra entry once when the form turns clean on the same page', () => {
		const { rerender } = mount(true)

		rerender({ dirty: false })
		rerender({ dirty: false })

		expect(go).toHaveBeenCalledTimes(1)
		expect(go).toHaveBeenCalledWith(-1)
	})

	it('pushes a new extra entry when a cleaned form is edited again', () => {
		const { rerender } = mount(true)

		rerender({ dirty: false })

		const length = history.length

		rerender({ dirty: true })

		expect(history.length).toBe(length + 1)
	})
})

describe('guardedNavigate', () => {
	it('runs the action at once when no form has unsaved changes', () => {
		const action = vi.fn()

		guardedNavigate(action)

		expect(action).toHaveBeenCalledTimes(1)
	})

	it('holds the action until the person confirms leaving a dirty form', () => {
		const { result } = mount(true)
		const action = vi.fn()

		act(() => guardedNavigate(action))

		expect(result.current.confirmOpen).toBe(true)
		expect(action).not.toHaveBeenCalled()

		act(() => result.current.leave())
		expect(go).toHaveBeenCalledWith(-1)
		expect(action).not.toHaveBeenCalled()

		act(() => pressBack())
		expect(action).toHaveBeenCalledTimes(1)
	})

	it('drops the action when the person stays', () => {
		const { result } = mount(true)
		const action = vi.fn()

		act(() => guardedNavigate(action))
		act(() => result.current.stay())

		expect(action).not.toHaveBeenCalled()
		expect(result.current.confirmOpen).toBe(false)
	})

	it('stops holding actions once the form is clean again', () => {
		const { rerender } = mount(true)
		const action = vi.fn()

		rerender({ dirty: false })
		guardedNavigate(action)

		expect(action).toHaveBeenCalledTimes(1)
	})
})
