'use client'

import type { ChildrenProps } from 'types/components'
import type { Theme, ThemeContextValue } from 'types/components/admin'
import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext<ThemeContextValue>({
	theme: 'dark',
	toggleTheme: () => {},
	setTheme: () => {},
	glass: false,
	toggleGlass: () => {},
	setGlass: () => {},
})

export const ThemeProvider = ({ children }: ChildrenProps) => {
	const [theme, setThemeState] = useState<Theme>('dark')
	const [glass, setGlassState] = useState(false)

	useEffect(() => {
		const stored = localStorage.getItem('kp.admin.theme') as Theme | null
		if (stored === 'light' || stored === 'dark') {
			setThemeState(stored)
			document.documentElement.classList.toggle('dark', stored === 'dark')
		} else {
			document.documentElement.classList.add('dark')
		}

		const on = localStorage.getItem('kp.admin.glass') === 'on'
		setGlassState(on)
		document.documentElement.classList.toggle('glass', on)
	}, [])

	const setTheme = (t: Theme) => {
		setThemeState(t)
		localStorage.setItem('kp.admin.theme', t)
		document.documentElement.classList.toggle('dark', t === 'dark')
	}

	const setGlass = (on: boolean) => {
		setGlassState(on)
		localStorage.setItem('kp.admin.glass', on ? 'on' : 'off')
		document.documentElement.classList.toggle('glass', on)
	}

	const toggleGlass = () => setGlass(!glass)

	const toggleTheme = () => {
		setTheme(theme === 'dark' ? 'light' : 'dark')
	}

	return (
		<ThemeContext.Provider value={{ theme, toggleTheme, setTheme, glass, toggleGlass, setGlass }}>
			{children}
		</ThemeContext.Provider>
	)
}

export const useTheme = () => {
	return useContext(ThemeContext)
}
