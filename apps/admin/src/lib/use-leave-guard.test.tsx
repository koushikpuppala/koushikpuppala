import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useLeaveGuard } from 'lib/use-leave-guard'

const link = (href: string) => {
	const anchor = document.createElement('a')

	anchor.href = href
	document.body.append(anchor)

	return anchor
}

const mount = (dirty: boolean) =>
	renderHook(({ dirty }) => useLeaveGuard(dirty), { initialProps: { dirty } })

afterEach(() => {
	document.body.innerHTML = ''
})

describe('useLeaveGuard', () => {
	it('stops a link click while the form has unsaved changes and asks first', () => {
		const { result } = mount(true)
		const click = new MouseEvent('click', { bubbles: true, cancelable: true })

		act(() => {
			link('/elsewhere').dispatchEvent(click)
		})

		expect(click.defaultPrevented).toBe(true)
		expect(result.current.confirmOpen).toBe(true)
	})

	it('lets a link through when nothing changed', () => {
		const { result } = mount(false)
		const click = new MouseEvent('click', { bubbles: true, cancelable: true })

		act(() => {
			link('/elsewhere').dispatchEvent(click)
		})

		expect(click.defaultPrevented).toBe(false)
		expect(result.current.confirmOpen).toBe(false)
	})

	it('keeps the form when the person chooses to stay', () => {
		const { result } = mount(true)

		act(() => {
			link('/elsewhere').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
		})
		act(() => result.current.stay())

		expect(result.current.confirmOpen).toBe(false)
	})

	it('asks again when a saved form is edited again', () => {
		const { result, rerender } = mount(true)

		act(() => result.current.finish('/list'))
		rerender({ dirty: false })
		rerender({ dirty: true })

		const click = new MouseEvent('click', { bubbles: true, cancelable: true })

		act(() => {
			link('/elsewhere').dispatchEvent(click)
		})

		expect(click.defaultPrevented).toBe(true)
		expect(result.current.confirmOpen).toBe(true)
	})

	it('asks again after the person discarded changes and edits once more', () => {
		const { result, rerender } = mount(true)

		act(() => {
			link('/elsewhere').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
		})
		act(() => result.current.leave())
		rerender({ dirty: false })
		rerender({ dirty: true })

		const click = new MouseEvent('click', { bubbles: true, cancelable: true })

		act(() => {
			link('/again').dispatchEvent(click)
		})

		expect(click.defaultPrevented).toBe(true)
	})

	it('prevents closing the tab only while there are unsaved changes', () => {
		const { rerender } = mount(true)
		const dirty = new Event('beforeunload', { cancelable: true })

		window.dispatchEvent(dirty)
		expect(dirty.defaultPrevented).toBe(true)

		rerender({ dirty: false })

		const clean = new Event('beforeunload', { cancelable: true })

		window.dispatchEvent(clean)
		expect(clean.defaultPrevented).toBe(false)
	})
})
