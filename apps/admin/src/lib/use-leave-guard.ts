'use client'

import type { LeaveGuardState } from 'types/components/admin'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

// The App Router has no navigation blocker, so a dirty page watches link clicks, the browser back
// button (through one extra history entry it can step over) and a tab close.
export const useLeaveGuard = (dirty: boolean): LeaveGuardState => {
	const router = useRouter()
	const [pending, setPending] = useState<(() => void) | null>(null)
	const bypass = useRef(false)
	const extraEntries = useRef(0)

	useEffect(() => {
		if (!dirty) return

		// Next keeps a left page's state, so reopening the same record would still carry the flag a save or discard set.
		bypass.current = false

		if (extraEntries.current === 0) {
			history.pushState(history.state, '', location.href)
			extraEntries.current = 1
		}

		const onBeforeUnload = (event: BeforeUnloadEvent) => {
			if (bypass.current) return

			event.preventDefault()
		}

		const onClick = (event: MouseEvent) => {
			if (bypass.current || event.defaultPrevented || event.button !== 0) return
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return

			const anchor = (event.target as Element | null)?.closest('a[href]')

			if (!(anchor instanceof HTMLAnchorElement) || anchor.target === '_blank') return

			const url = new URL(anchor.href, location.href)

			if (url.origin !== location.origin) return
			if (url.pathname + url.search === location.pathname + location.search) return

			event.preventDefault()
			event.stopPropagation()
			setPending(() => () => router.push(url.pathname + url.search + url.hash))
		}

		const onPopState = () => {
			if (bypass.current) return

			history.pushState(history.state, '', location.href)
			setPending(() => () => {
				bypass.current = true
				history.go(-(1 + extraEntries.current))
			})
		}

		window.addEventListener('beforeunload', onBeforeUnload)
		window.addEventListener('popstate', onPopState)
		document.addEventListener('click', onClick, true)

		return () => {
			window.removeEventListener('beforeunload', onBeforeUnload)
			window.removeEventListener('popstate', onPopState)
			document.removeEventListener('click', onClick, true)
		}
	}, [dirty, router])

	const goBack = (fallbackHref: string) => {
		const leaveNow = () => {
			bypass.current = true

			if (history.length <= 1) return router.push(fallbackHref)
			if (extraEntries.current > 0) return history.go(-(1 + extraEntries.current))

			router.back()
		}

		if (dirty) setPending(() => leaveNow)
		else leaveNow()
	}

	return {
		confirmOpen: pending !== null,
		stay: () => setPending(null),
		leave: () => {
			const action = pending

			setPending(null)
			bypass.current = true
			action?.()
		},
		goBack,
		finish: href => {
			bypass.current = true
			router.replace(href)
		},
	}
}
