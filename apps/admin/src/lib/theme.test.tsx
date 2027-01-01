import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ThemeProvider, useTheme } from './theme'

describe('glass preference', () => {
	beforeEach(() => {
		localStorage.clear()
		document.documentElement.className = ''
	})

	it('starts with glass on when nothing is stored', () => {
		const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })

		expect(result.current.glass).toBe(true)
		expect(document.documentElement.classList.contains('glass')).toBe(true)
	})

	it('stays flat when off is stored', () => {
		localStorage.setItem('kp.admin.glass', 'off')
		const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })

		expect(result.current.glass).toBe(false)
		expect(document.documentElement.classList.contains('glass')).toBe(false)
	})

	it('toggles, stores the choice and sets the class on the page', () => {
		const { result } = renderHook(() => useTheme(), { wrapper: ThemeProvider })

		act(() => result.current.toggleGlass())
		expect(result.current.glass).toBe(false)
		expect(localStorage.getItem('kp.admin.glass')).toBe('off')
		expect(document.documentElement.classList.contains('glass')).toBe(false)

		act(() => result.current.toggleGlass())
		expect(localStorage.getItem('kp.admin.glass')).toBe('on')
		expect(document.documentElement.classList.contains('glass')).toBe(true)
	})
})
