'use client'

import type {
	AuthContextValue,
	AuthLoginResponse,
	AuthNotice,
	AuthRequestError,
	AuthStage,
	AuthUserResponse,
	SessionUser,
} from 'types/auth'
import type { ChildrenProps } from 'types/components'
import {
	GoogleAuthProvider,
	onAuthStateChanged,
	signInWithEmailAndPassword,
	signInWithPopup,
	signOut,
} from 'firebase/auth'
import { useRouter } from 'next/navigation'
import { adminFetch } from 'lib/api-client'
import { getFirebaseAuth } from 'lib/firebase'
import { destinationFrom } from 'lib/destination'
import { useSessionWatch } from 'lib/use-session-watch'
import { guardedNavigate } from 'lib/use-leave-guard'
import { clearSessionId, readSessionId, writeSessionId } from 'lib/session-cookie'
import {
	describeAuthFailure,
	describeSessionEnded,
	describeSessionFailure,
	noAccessNotice,
	requestError,
} from 'lib/auth-notice'
import { createContext, useContext, useEffect, useRef, useState } from 'react'

const AuthContext = createContext<AuthContextValue>({
	user: null,
	loading: true,
	stage: 'session',
	notice: null,
	login: async () => null,
	loginWithGoogle: async () => null,
	recheck: async () => null,
	logout: async () => {},
})

const STUDIO_ROLES: ReadonlyArray<SessionUser['role']> = ['ADMIN', 'EDITOR']

// A missing or unsuitable role is reported as a 403 so it maps to the same notice as the API's own.
const toAdminUser = (user: AuthUserResponse): SessionUser => {
	if (!user.id || !user.role || !STUDIO_ROLES.includes(user.role))
		throw requestError('Your account does not have access to Folio Desk.', 403)

	return {
		id: user.id,
		email: user.email,
		role: user.role,
		avatarUrl: user.photoUrl,
		displayName: user.displayName || user.email,
	}
}

const loadServerUser = async (endpoint: '/api/v1/auth/login' | '/api/v1/auth/me') => {
	const res = await adminFetch<AuthLoginResponse>(endpoint, {
		method: endpoint === '/api/v1/auth/login' ? 'POST' : 'GET',
	})

	if (!res.data) throw requestError(res.error, res.statusCode)

	// Only a login response carries the id; it replaces any older one as soon as the API has accepted the sign in.
	if (endpoint === '/api/v1/auth/login' && res.data.sessionId) writeSessionId(res.data.sessionId)

	return toAdminUser(res.data)
}

export const AuthProvider = ({ children }: ChildrenProps) => {
	const [user, setUser] = useState<SessionUser | null>(null)
	const [loading, setLoading] = useState(true)
	const [stage, setStage] = useState<AuthStage>('session')
	const [notice, setNotice] = useState<AuthNotice | null>(null)
	const router = useRouter()
	const held = useRef<SessionUser | null>(null)
	const attempt = useRef(0)
	const attempting = useRef(false)
	const checkSession = useRef<() => Promise<AuthNotice | null>>(async () => null)

	const hold = (next: SessionUser | null) => {
		held.current = next
		setUser(next)
	}

	// An unreachable API says nothing about the saved session, so Firebase keeps it for Try again.
	const checkSavedSession = async (retried = false): Promise<AuthNotice | null> => {
		const sentWith = readSessionId()

		try {
			hold(await loadServerUser('/api/v1/auth/me'))
			setNotice(null)
			setStage('ready')

			return null
		} catch (error) {
			// Another tab may have signed in while this request was on its way with the old id, and one tab
			// must not sign out another tab's new sign in.
			if (
				!retried &&
				(error as AuthRequestError).statusCode === 401 &&
				readSessionId() !== sentWith
			)
				return checkSavedSession(true)

			const failure = describeSessionFailure(error)

			hold(null)
			setNotice(failure)
			setStage('signed-out')

			if (failure?.kind !== 'unavailable') {
				clearSessionId()
				await signOut(getFirebaseAuth())
			}

			return failure
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => {
		checkSession.current = checkSavedSession
	})

	useEffect(() => {
		return onAuthStateChanged(getFirebaseAuth(), async firebaseUser => {
			if (attempting.current) return

			// The signed out change never touches the notice: the code that signed the person out set it first.
			if (!firebaseUser) {
				hold(null)
				setStage('signed-out')
				setLoading(false)
				return
			}

			setStage('access')
			await checkSession.current()
		})
	}, [])

	const endSession = async (reason: string | null) => {
		if (!held.current || attempting.current) return

		setNotice(describeSessionEnded(reason))
		hold(null)
		setStage('signed-out')
		clearSessionId()
		await signOut(getFirebaseAuth())
	}

	useSessionWatch({
		active: stage === 'ready' && user !== null,
		onRefused: endSession,
		onUser: async response => {
			if (attempting.current) return

			try {
				const next = toAdminUser(response)

				// The same object is kept when nothing changed, so the studio does not re render.
				setUser(prev => {
					const kept = JSON.stringify(prev) === JSON.stringify(next) ? prev : next
					held.current = kept

					return kept
				})
			} catch {
				setNotice(noAccessNotice())
				hold(null)
				setStage('signed-out')
				clearSessionId()
				await signOut(getFirebaseAuth())
			}
		},
	})

	const signInWith = async (provider: () => Promise<unknown>): Promise<AuthNotice | null> => {
		const id = ++attempt.current
		attempting.current = true
		setNotice(null)
		setLoading(true)

		let firebaseAccepted = false

		try {
			await provider()
			firebaseAccepted = true

			const next = await loadServerUser('/api/v1/auth/login')

			// A newer attempt owns the screen now, so this result is dropped.
			if (id !== attempt.current) return null

			hold(next)
			setStage('ready')
			router.push(destinationFrom(window.location.search))

			return null
		} catch (error) {
			if (id !== attempt.current) return null

			const failure = describeAuthFailure(error)

			hold(null)

			// The notice is already decided, so the next startup finds no saved session and shows no second one.
			if (firebaseAccepted) {
				clearSessionId()
				await signOut(getFirebaseAuth())
			}

			return failure
		} finally {
			if (id === attempt.current) {
				attempting.current = false
				setLoading(false)
			}
		}
	}

	const login = (email: string, pass: string) =>
		signInWith(() => signInWithEmailAndPassword(getFirebaseAuth(), email, pass))

	const loginWithGoogle = () =>
		signInWith(() => signInWithPopup(getFirebaseAuth(), new GoogleAuthProvider()))

	const recheck = async () => {
		setNotice(null)
		setLoading(true)
		setStage('access')

		return checkSession.current()
	}

	const performLogout = async () => {
		setNotice(null)

		// Revoke the session on the server first, while the ID token is still available to send.
		await adminFetch('/api/v1/auth/logout', { method: 'POST' })
		clearSessionId()
		await signOut(getFirebaseAuth())
		hold(null)
		setStage('signed-out')
		router.push('/login')
	}

	// A person signing out asks first when a form has unsaved changes; the 401 sign outs above do not.
	const logout = async () => {
		let signingOut: Promise<void> | undefined

		guardedNavigate(() => {
			signingOut = performLogout()
		})

		await signingOut
	}

	return (
		<AuthContext.Provider
			value={{ user, loading, stage, notice, login, loginWithGoogle, recheck, logout }}>
			{children}
		</AuthContext.Provider>
	)
}

export const useAuth = () => {
	return useContext(AuthContext)
}
