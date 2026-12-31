'use client'

import type { LeaveGuardState, LeaveInterceptor } from 'types/components/admin'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

// Dirty pages register here so code that navigates without an anchor (the command palette, sign
// out) can ask first. The most recently registered page is the one on top.
const interceptors: LeaveInterceptor[] = []

// Runs `action` now, or after the person confirms when a dirty form is open.
export const guardedNavigate = (action: () => void): void => {
	const top = interceptors[interceptors.length - 1]

	if (top) top(action)
	else action()
}

// The App Router has no navigation blocker, so a dirty page watches link clicks, the browser back
// button (through one extra history entry it can step over) and a tab close.
export const useLeaveGuard = (dirty: boolean): LeaveGuardState => {
	const router = useRouter()
	// A new router object must not re-run the listeners' effect, which would reset the bypass flag mid-leave.
	const routerRef = useRef(router)
	routerRef.current = router
	const [pending, setPending] = useState<(() => void) | null>(null)
	const bypass = useRef(false)
	const extraEntries = useRef(0)

	// Steps back over the extra entry before `then` runs, so the stack holds no duplicate of this page.
	const unwind = (then: () => void) => {
		bypass.current = true

		if (extraEntries.current === 0) return then()

		extraEntries.current = 0
		window.addEventListener('popstate', then, { once: true })
		history.go(-1)
	}

	useEffect(() => {
		if (!dirty) return

		// Next keeps a left page's state, so reopening the same record would still carry the flag a save or discard set.
		bypass.current = false

		if (extraEntries.current === 0) {
			history.pushState(history.state, '', location.href)
			extraEntries.current = 1
		}

		const interceptor: LeaveInterceptor = action => setPending(() => () => unwind(action))

		interceptors.push(interceptor)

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
			interceptor(() => routerRef.current.push(url.pathname + url.search + url.hash))
		}

		const onPopState = () => {
			if (bypass.current || interceptors[interceptors.length - 1] !== interceptor) return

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
			interceptors.splice(interceptors.indexOf(interceptor), 1)
			window.removeEventListener('beforeunload', onBeforeUnload)
			window.removeEventListener('popstate', onPopState)
			document.removeEventListener('click', onClick, true)
		}
	}, [dirty])

	// A form that turns clean on the same page (saved in place, or discarded) gives its extra entry
	// back, so Back does not need a second press.
	useEffect(() => {
		if (dirty || extraEntries.current === 0) return

		bypass.current = true
		extraEntries.current = 0
		history.go(-1)
	}, [dirty])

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
		finish: href => unwind(() => router.replace(href)),
	}
}
