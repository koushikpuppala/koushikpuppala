import type { ReactNode } from 'react'
import type { AuthNotice } from 'types/auth'

import { AuthProvider, useAuth } from 'lib/auth'
import { clearSessionId, readSessionId, writeSessionId } from 'lib/session-cookie'
import { act, renderHook, waitFor } from '@testing-library/react'
import { useLeaveGuard } from 'lib/use-leave-guard'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, replace: vi.fn() }) }))

const adminFetch = vi.fn()
vi.mock('lib/api-client', () => ({ adminFetch: (...args: unknown[]) => adminFetch(...args) }))
vi.mock('lib/firebase', () => ({ getFirebaseAuth: () => ({}) }))

let authListener: (user: object | null) => Promise<void> = async () => {}
const signOut = vi.fn()
const signInWithEmailAndPassword = vi.fn()
vi.mock('firebase/auth', () => ({
	GoogleAuthProvider: class {},
	signInWithPopup: vi.fn(),
	signOut: () => signOut(),
	signInWithEmailAndPassword: (...args: unknown[]) => signInWithEmailAndPassword(...args),
	onAuthStateChanged: (_auth: unknown, listener: typeof authListener) => {
		authListener = listener
		return () => {}
	},
}))

const serverUser = (role: string) => ({
	data: { id: 'u1', email: 'kp@example.com', displayName: 'KP', role },
	error: null,
})

const withSession = (sessionId: string) => ({
	data: { id: 'u1', email: 'kp@example.com', displayName: 'KP', role: 'ADMIN', sessionId },
	error: null,
})

const failure = (error: string, statusCode: number) => ({ data: null, error, statusCode })

const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>

const loginAs = async (result: { current: ReturnType<typeof useAuth> }) => {
	let notice: AuthNotice | null = null

	await act(async () => {
		notice = await result.current.login('kp@example.com', 'pw')
	})

	return notice
}

describe('AuthProvider', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		clearSessionId()
		signInWithEmailAndPassword.mockResolvedValue({})
	})

	it.each(['ADMIN', 'EDITOR'])('lets an %s into the studio', async role => {
		adminFetch.mockResolvedValue(serverUser(role))
		const { result } = renderHook(useAuth, { wrapper })

		expect(await loginAs(result)).toBeNull()

		expect(adminFetch).toHaveBeenCalledWith('/api/v1/auth/login', { method: 'POST' })
		expect(result.current.user).toMatchObject({ id: 'u1', role })
		expect(push).toHaveBeenCalledWith('/')
	})

	it('refuses a USER account with the no access notice and signs it out again', async () => {
		adminFetch.mockResolvedValue(serverUser('USER'))
		const { result } = renderHook(useAuth, { wrapper })

		expect(await loginAs(result)).toEqual({
			kind: 'refused',
			title: 'Your account does not have access to Folio Desk.',
			detail: 'Ask the site owner to give you a role.',
		})

		expect(signOut).toHaveBeenCalled()
		expect(result.current.user).toBeNull()
		expect(push).not.toHaveBeenCalled()
	})

	it('names an inactive account from the API sentence and signs Firebase out', async () => {
		adminFetch.mockResolvedValue(failure('Your account is inactive.', 401))
		const { result } = renderHook(useAuth, { wrapper })

		expect(await loginAs(result)).toMatchObject({
			kind: 'refused',
			title: 'Your account is inactive. Ask the site owner to activate it.',
		})
		expect(signOut).toHaveBeenCalled()
	})

	it('reports the API being down as unavailable and signs Firebase out', async () => {
		adminFetch.mockResolvedValue(failure('Network error', 503))
		const { result } = renderHook(useAuth, { wrapper })

		expect(await loginAs(result)).toMatchObject({ kind: 'unavailable' })
		expect(signOut).toHaveBeenCalled()
	})

	it('returns the refused notice for wrong credentials without signing out', async () => {
		signInWithEmailAndPassword.mockRejectedValue(
			Object.assign(new Error('Firebase: Error (auth/invalid-credential).'), {
				code: 'auth/invalid-credential',
			}),
		)
		const { result } = renderHook(useAuth, { wrapper })

		expect(await loginAs(result)).toEqual({
			kind: 'refused',
			title: 'Incorrect email or password.',
		})
		expect(adminFetch).not.toHaveBeenCalled()
		expect(signOut).not.toHaveBeenCalled()
	})

	it('returns nothing when the Google window is closed', async () => {
		signInWithEmailAndPassword.mockRejectedValue(
			Object.assign(new Error('closed'), { code: 'auth/popup-closed-by-user' }),
		)
		const { result } = renderHook(useAuth, { wrapper })

		expect(await loginAs(result)).toBeNull()
	})

	it('does not race /auth/me while an explicit sign in registers the user', async () => {
		adminFetch.mockResolvedValue(serverUser('ADMIN'))
		signInWithEmailAndPassword.mockImplementation(async () => authListener({ uid: 'f1' }))
		const { result } = renderHook(useAuth, { wrapper })

		await loginAs(result)

		const endpoints = adminFetch.mock.calls.map(([endpoint]) => endpoint)
		expect(endpoints).toEqual(['/api/v1/auth/login'])
	})

	it('drops the result of an attempt that a newer one replaced', async () => {
		let finishFirst: (value: unknown) => void = () => {}
		signInWithEmailAndPassword.mockReturnValueOnce(new Promise(resolve => (finishFirst = resolve)))
		adminFetch.mockResolvedValue(serverUser('ADMIN'))
		const { result } = renderHook(useAuth, { wrapper })

		let first: AuthNotice | null = { kind: 'refused', title: 'unset' }
		act(() => {
			void result.current.login('kp@example.com', 'one').then(notice => (first = notice))
		})

		await loginAs(result)
		adminFetch.mockResolvedValue(failure('Your account is inactive.', 401))
		signOut.mockClear()

		await act(async () => finishFirst({}))

		expect(first).toBeNull()
		expect(signOut).not.toHaveBeenCalled()
		expect(result.current.user).toMatchObject({ id: 'u1' })
	})

	it('restores the session from /auth/me on reload', async () => {
		adminFetch.mockResolvedValue(serverUser('EDITOR'))
		const { result } = renderHook(useAuth, { wrapper })

		await act(() => authListener({ uid: 'f1' }))

		await waitFor(() => expect(result.current.loading).toBe(false))
		expect(adminFetch).toHaveBeenCalledWith('/api/v1/auth/me', { method: 'GET' })
		expect(result.current.user?.role).toBe('EDITOR')
	})

	it('moves through the startup stages while restoring a session', async () => {
		let resolveMe: (value: unknown) => void = () => {}
		adminFetch.mockReturnValue(new Promise(resolve => (resolveMe = resolve)))
		const { result } = renderHook(useAuth, { wrapper })

		expect(result.current.stage).toBe('session')

		act(() => {
			void authListener({ uid: 'f1' })
		})
		await waitFor(() => expect(result.current.stage).toBe('access'))

		await act(async () => resolveMe(serverUser('ADMIN')))
		await waitFor(() => expect(result.current.stage).toBe('ready'))
	})

	it('shows no access when a restored session has no studio role', async () => {
		adminFetch.mockResolvedValue(serverUser('USER'))
		const { result } = renderHook(useAuth, { wrapper })

		await act(() => authListener({ uid: 'f1' }))

		await waitFor(() => expect(result.current.stage).toBe('signed-out'))
		expect(result.current.notice).toMatchObject({
			kind: 'refused',
			title: 'Your account does not have access to Folio Desk.',
		})
		expect(signOut).toHaveBeenCalled()
	})

	it('shows the ended notice when a saved session is refused with a 401', async () => {
		adminFetch.mockResolvedValue(failure('Session has been revoked or expired.', 401))
		const { result } = renderHook(useAuth, { wrapper })

		await act(() => authListener({ uid: 'f1' }))

		await waitFor(() => expect(result.current.stage).toBe('signed-out'))
		expect(result.current.notice).toEqual({
			kind: 'ended',
			title: 'You were signed out.',
			detail: 'Session has been revoked or expired.',
		})
		expect(signOut).toHaveBeenCalled()
	})

	it('keeps the saved session and offers Try again when the API is unreachable at startup', async () => {
		adminFetch.mockResolvedValue(failure('Network error', 503))
		const { result } = renderHook(useAuth, { wrapper })

		await act(() => authListener({ uid: 'f1' }))

		await waitFor(() => expect(result.current.notice?.kind).toBe('unavailable'))
		expect(signOut).not.toHaveBeenCalled()

		adminFetch.mockResolvedValue(serverUser('ADMIN'))
		await act(async () => {
			await result.current.recheck()
		})

		expect(adminFetch).toHaveBeenLastCalledWith('/api/v1/auth/me', { method: 'GET' })
		expect(result.current.user).toMatchObject({ id: 'u1' })
		expect(result.current.notice).toBeNull()
		expect(result.current.stage).toBe('ready')
	})

	it('is signed out with no notice when there is no saved session', async () => {
		const { result } = renderHook(useAuth, { wrapper })

		await act(() => authListener(null))

		expect(result.current.stage).toBe('signed-out')
		expect(result.current.notice).toBeNull()
	})

	it('clears the notice only when a new attempt is sent', async () => {
		adminFetch.mockResolvedValue(failure('Session has been revoked or expired.', 401))
		const { result } = renderHook(useAuth, { wrapper })
		await act(() => authListener({ uid: 'f1' }))
		await waitFor(() => expect(result.current.notice?.kind).toBe('ended'))

		await act(() => authListener(null))
		expect(result.current.notice?.kind).toBe('ended')

		adminFetch.mockResolvedValue(serverUser('ADMIN'))
		await loginAs(result)
		expect(result.current.notice).toBeNull()
	})

	it('returns to the page that was asked for after signing in', async () => {
		adminFetch.mockResolvedValue(serverUser('ADMIN'))
		window.history.replaceState(null, '', '/login?next=%2Fcontent%2Fprojects')
		const { result } = renderHook(useAuth, { wrapper })

		await loginAs(result)

		expect(push).toHaveBeenCalledWith('/content/projects')
		window.history.replaceState(null, '', '/')
	})

	describe('the session cookie', () => {
		it('is written from a login response and replaces an older one', async () => {
			writeSessionId('old-session')
			adminFetch.mockResolvedValue(withSession('new-session'))
			const { result } = renderHook(useAuth, { wrapper })

			await loginAs(result)

			expect(readSessionId()).toBe('new-session')
		})

		it('is not written when the response carries no session id', async () => {
			adminFetch.mockResolvedValue(serverUser('ADMIN'))
			const { result } = renderHook(useAuth, { wrapper })

			await loginAs(result)

			expect(readSessionId()).toBeNull()
		})

		it('is written again by a Google sign in', async () => {
			adminFetch.mockResolvedValue(withSession('google-session'))
			const { result } = renderHook(useAuth, { wrapper })

			await act(async () => {
				await result.current.loginWithGoogle()
			})

			expect(readSessionId()).toBe('google-session')
		})

		it('is not cleared when a sign in starts, nor by a refused password', async () => {
			writeSessionId('kept')
			signInWithEmailAndPassword.mockRejectedValue(
				Object.assign(new Error('wrong'), { code: 'auth/invalid-credential' }),
			)
			const { result } = renderHook(useAuth, { wrapper })

			await loginAs(result)

			expect(signOut).not.toHaveBeenCalled()
			expect(readSessionId()).toBe('kept')
		})

		it.each([
			['a sign in the API refused', failure('Your account is inactive.', 401)],
			['an account with no studio role', serverUser('USER')],
		])('is cleared with Firebase after %s', async (_, response) => {
			writeSessionId('s1')
			adminFetch.mockResolvedValue(response)
			const { result } = renderHook(useAuth, { wrapper })

			await loginAs(result)

			expect(signOut).toHaveBeenCalled()
			expect(readSessionId()).toBeNull()
		})

		it('is cleared with Firebase when a saved session is refused', async () => {
			writeSessionId('s1')
			adminFetch.mockResolvedValue(failure('Session has been revoked or expired.', 401))
			const { result } = renderHook(useAuth, { wrapper })

			await act(() => authListener({ uid: 'f1' }))

			await waitFor(() => expect(result.current.stage).toBe('signed-out'))
			expect(signOut).toHaveBeenCalled()
			expect(readSessionId()).toBeNull()
		})

		it('is kept when the API is unreachable, and through Try again', async () => {
			writeSessionId('s1')
			adminFetch.mockResolvedValue(failure('Network error', 503))
			const { result } = renderHook(useAuth, { wrapper })

			await act(() => authListener({ uid: 'f1' }))
			await waitFor(() => expect(result.current.notice?.kind).toBe('unavailable'))

			expect(readSessionId()).toBe('s1')

			adminFetch.mockResolvedValue(serverUser('ADMIN'))
			await act(async () => {
				await result.current.recheck()
			})

			expect(readSessionId()).toBe('s1')
			expect(result.current.stage).toBe('ready')
		})

		it('is cleared on a sign out the person asked for', async () => {
			writeSessionId('s1')
			adminFetch.mockResolvedValue(serverUser('ADMIN'))
			const { result } = renderHook(useAuth, { wrapper })
			await act(() => authListener({ uid: 'f1' }))

			adminFetch.mockResolvedValue({ data: null, error: null, statusCode: 204 })
			await act(() => result.current.logout())

			expect(readSessionId()).toBeNull()
		})

		it('waits for the person to confirm when a form has unsaved changes', async () => {
			adminFetch.mockResolvedValue(serverUser('ADMIN'))
			const { result } = renderHook(useAuth, { wrapper })
			await act(() => authListener({ uid: 'f1' }))
			const guard = renderHook(() => useLeaveGuard(true))

			adminFetch.mockClear()
			adminFetch.mockResolvedValue({ data: null, error: null, statusCode: 204 })
			await act(() => result.current.logout())

			expect(guard.result.current.confirmOpen).toBe(true)
			expect(adminFetch).not.toHaveBeenCalledWith('/api/v1/auth/logout', expect.anything())

			act(() => guard.result.current.leave())

			await waitFor(() =>
				expect(adminFetch).toHaveBeenCalledWith('/api/v1/auth/logout', { method: 'POST' }),
			)
		})

		it('asks again once when another tab signed in while the check was on its way', async () => {
			writeSessionId('old')
			adminFetch.mockImplementationOnce(async () => {
				writeSessionId('new')

				return failure('Session has been revoked or expired.', 401)
			})
			adminFetch.mockResolvedValue(serverUser('ADMIN'))
			const { result } = renderHook(useAuth, { wrapper })

			await act(() => authListener({ uid: 'f1' }))

			await waitFor(() => expect(result.current.stage).toBe('ready'))
			expect(adminFetch).toHaveBeenCalledTimes(2)
			expect(signOut).not.toHaveBeenCalled()
			expect(readSessionId()).toBe('new')
		})

		it('asks only once more, then signs out', async () => {
			let turn = 0
			adminFetch.mockImplementation(async () => {
				writeSessionId(`s${++turn}`)

				return failure('Session has been revoked or expired.', 401)
			})
			const { result } = renderHook(useAuth, { wrapper })

			await act(() => authListener({ uid: 'f1' }))

			await waitFor(() => expect(result.current.stage).toBe('signed-out'))
			expect(adminFetch).toHaveBeenCalledTimes(2)
			expect(signOut).toHaveBeenCalled()
		})

		it('does not ask again when the cookie did not change', async () => {
			writeSessionId('same')
			adminFetch.mockResolvedValue(failure('Session has been revoked or expired.', 401))
			const { result } = renderHook(useAuth, { wrapper })

			await act(() => authListener({ uid: 'f1' }))

			await waitFor(() => expect(result.current.stage).toBe('signed-out'))
			expect(adminFetch).toHaveBeenCalledTimes(1)
		})
	})

	describe('while the studio stays open', () => {
		const signedIn = async () => {
			adminFetch.mockResolvedValue(serverUser('ADMIN'))
			const hook = renderHook(useAuth, { wrapper })
			await act(() => authListener({ uid: 'f1' }))

			return hook
		}

		beforeEach(() => vi.useFakeTimers())
		afterEach(() => vi.useRealTimers())

		it('signs out with the ended notice once the server refuses the session', async () => {
			const { result } = await signedIn()
			adminFetch.mockResolvedValue(failure('Session has been revoked or expired.', 401))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(signOut).toHaveBeenCalled()
			expect(result.current.user).toBeNull()
			expect(result.current.notice).toEqual({
				kind: 'ended',
				title: 'You were signed out.',
				detail: 'Session has been revoked or expired.',
			})
		})

		it('clears the cookie with the ended notice', async () => {
			writeSessionId('s1')
			await signedIn()
			adminFetch.mockResolvedValue(failure('Session has been revoked or expired.', 401))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(readSessionId()).toBeNull()
		})

		it('checks again before ending when another tab changed the cookie during the request', async () => {
			writeSessionId('old')
			const { result } = await signedIn()
			adminFetch.mockClear()
			adminFetch.mockImplementationOnce(async () => {
				writeSessionId('new')

				return failure('Session has been revoked or expired.', 401)
			})
			adminFetch.mockResolvedValue(serverUser('ADMIN'))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(adminFetch).toHaveBeenCalledTimes(2)
			expect(signOut).not.toHaveBeenCalled()
			expect(result.current.user).toMatchObject({ id: 'u1' })
		})

		it('never shows framework text as the reason', async () => {
			const { result } = await signedIn()
			adminFetch.mockResolvedValue(failure('Unauthorized', 401))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(result.current.notice?.detail).toBe('Your session expired or was ended.')
		})

		it('does not show ended while a sign in attempt is running', async () => {
			const { result } = await signedIn()
			signInWithEmailAndPassword.mockReturnValue(new Promise(() => {}))
			act(() => {
				void result.current.login('kp@example.com', 'pw')
			})
			adminFetch.mockResolvedValue(failure('Session has been revoked or expired.', 401))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(result.current.notice).toBeNull()
			expect(signOut).not.toHaveBeenCalled()
		})

		it('checks again when the window is looked at', async () => {
			await signedIn()
			adminFetch.mockClear()

			await act(async () => {
				window.dispatchEvent(new Event('focus'))
			})

			expect(adminFetch).toHaveBeenCalledWith('/api/v1/auth/me', { method: 'GET' })
		})

		it('keeps the person signed in when the server cannot be reached', async () => {
			const { result } = await signedIn()
			adminFetch.mockResolvedValue(failure('Network error', 503))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(signOut).not.toHaveBeenCalled()
			expect(result.current.user).toMatchObject({ id: 'u1' })
			expect(result.current.notice).toBeNull()
		})

		it('picks up a changed role', async () => {
			const { result } = await signedIn()
			adminFetch.mockResolvedValue(serverUser('EDITOR'))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(result.current.user).toMatchObject({ role: 'EDITOR' })
		})

		it('shows no access when the role is lost', async () => {
			const { result } = await signedIn()
			adminFetch.mockResolvedValue(serverUser('USER'))

			await act(() => vi.advanceTimersByTimeAsync(60_000))

			expect(result.current.user).toBeNull()
			expect(result.current.notice).toMatchObject({
				kind: 'refused',
				title: 'Your account does not have access to Folio Desk.',
			})
			expect(signOut).toHaveBeenCalled()
		})

		it('shows no notice after an explicit sign out', async () => {
			const { result } = await signedIn()
			adminFetch.mockResolvedValue({ data: null, error: null, statusCode: 204 })

			await act(() => result.current.logout())

			expect(signOut).toHaveBeenCalled()
			expect(result.current.notice).toBeNull()
			expect(push).toHaveBeenCalledWith('/login')
		})
	})
})
