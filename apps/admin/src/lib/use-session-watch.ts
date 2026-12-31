'use client'

import type { AuthUserResponse, SessionWatchOptions } from 'types/auth'
import { useEffect, useRef } from 'react'
import { adminFetch } from 'lib/api-client'
import { readSessionId } from 'lib/session-cookie'

const CHECK_MS = 60_000

// How a sign in ended elsewhere, or a changed role, reaches a page that stays open: the server is
// asked every minute and whenever the window is looked at again.
export const useSessionWatch = ({ active, onUser, onRefused }: SessionWatchOptions) => {
	const latest = useRef({ onUser, onRefused })

	useEffect(() => {
		latest.current = { onUser, onRefused }
	})

	useEffect(() => {
		if (!active) return

		let stopped = false

		const check = async (retried = false): Promise<void> => {
			const sentWith = readSessionId()

			const res = await adminFetch<AuthUserResponse>('/api/v1/auth/me', { method: 'GET' })

			if (stopped) return

			if (res.statusCode === 401) {
				// Another tab may have signed in while this request carried the old id; ask again with the new one.
				if (!retried && readSessionId() !== sentWith) return check(true)

				// Only a refusal ends the sign in. A server that cannot be reached says nothing about it.
				return latest.current.onRefused(res.error)
			}

			if (res.data) latest.current.onUser(res.data)
		}

		const lookedAt = () => {
			if (document.visibilityState !== 'hidden') check()
		}

		const timer = setInterval(() => check(), CHECK_MS)
		window.addEventListener('focus', lookedAt)
		document.addEventListener('visibilitychange', lookedAt)

		return () => {
			stopped = true
			clearInterval(timer)
			window.removeEventListener('focus', lookedAt)
			document.removeEventListener('visibilitychange', lookedAt)
		}
	}, [active])
}
