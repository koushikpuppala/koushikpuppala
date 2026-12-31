import type { AuthNotice } from 'types/auth'
import userEvent from '@testing-library/user-event'
import { LoginView } from 'components/auth/login-view'
import { render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
	login: vi.fn(),
	loginWithGoogle: vi.fn(),
	recheck: vi.fn(),
	loading: false,
	notice: null as AuthNotice | null,
}))
vi.mock('lib/auth', () => ({ useAuth: () => auth }))

// The router's search params change with the route; window.location only catches up after the commit.
const route = vi.hoisted(() => ({ search: '' }))
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(route.search) }))

const WRONG: AuthNotice = { kind: 'refused', title: 'Incorrect email or password.' }
const UNAVAILABLE: AuthNotice = {
	kind: 'unavailable',
	title: 'Sign in cannot be checked right now. Please try again.',
}

const email = () => screen.getByLabelText('Email')
const password = () => screen.getByLabelText('Password')
const signInButton = () => screen.getByRole('button', { name: 'Sign in' })
const googleButton = () => screen.getByRole('button', { name: 'Continue with Google' })

const fill = async (address = 'kp@example.com', secret = 'secret') => {
	await userEvent.type(email(), address)
	await userEvent.type(password(), secret)
}

const submit = async () => userEvent.click(signInButton())

describe('LoginView', () => {
	beforeEach(() => {
		vi.clearAllMocks()
		auth.loading = false
		auth.notice = null
		route.search = ''
		auth.login.mockResolvedValue(null)
		auth.loginWithGoogle.mockResolvedValue(null)
		auth.recheck.mockResolvedValue(null)
	})

	describe('the screen', () => {
		it('shows the approved form copy under one heading', () => {
			render(<LoginView />)

			expect(screen.getAllByRole('heading')).toHaveLength(1)
			expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Sign in to your desk')
			expect(screen.getByText('Use your admin email and password.')).toBeInTheDocument()
			expect(email()).toHaveAttribute('placeholder', 'you@example.com')
			expect(email()).toHaveAttribute('autocomplete', 'email')
			expect(password()).toHaveAttribute('autocomplete', 'current-password')
			expect(screen.getByText('or')).toBeInTheDocument()
			expect(screen.getByText('Need access? Ask the site owner.')).toBeInTheDocument()
		})

		it('shows the brand panel as an aside with the approved copy and points', () => {
			render(<LoginView />)

			const panel = screen.getByRole('complementary', { name: 'About Folio Desk' })
			expect(within(panel).getByText('Your portfolio, managed in one place.')).toBeInTheDocument()
			expect(
				within(panel).getByText(
					'Edit pages, manage media and read messages for koushikpuppala.com.',
				),
			).toBeInTheDocument()
			expect(
				within(panel)
					.getAllByRole('listitem')
					.map(item => item.textContent),
			).toEqual(['Pages and projects', 'Media and resume', 'Messages & health'])
			expect(within(panel).queryByRole('heading')).not.toBeInTheDocument()
		})

		it('draws an aria hidden illustration without gradients or text', () => {
			render(<LoginView />)

			const drawing = screen.getByRole('complementary').querySelector('svg')
			expect(drawing).toHaveAttribute('aria-hidden', 'true')
			expect(drawing?.querySelector('linearGradient, radialGradient, text')).toBeNull()
		})

		it('offers no demo or bypass login and no forgot password link', () => {
			render(<LoginView />)

			expect(screen.queryByRole('button', { name: /demo|dev admin|local/i })).not.toBeInTheDocument()
			expect(screen.queryByText(/forgot/i)).not.toBeInTheDocument()
		})

		it('shows and hides the password', async () => {
			render(<LoginView />)

			const toggle = screen.getByRole('button', { name: 'Show password' })
			expect(toggle).toHaveAttribute('aria-pressed', 'false')
			expect(password()).toHaveAttribute('type', 'password')

			await userEvent.click(toggle)

			expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
				'aria-pressed',
				'true',
			)
			expect(password()).toHaveAttribute('type', 'text')
		})
	})

	describe('checking the fields', () => {
		it('shows both messages, focuses Email and sends nothing for an empty submit', async () => {
			render(<LoginView />)

			await submit()

			expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
			expect(screen.getByText('Enter your password.')).toBeInTheDocument()
			expect(email()).toHaveFocus()
			expect(email()).toHaveAttribute('aria-invalid', 'true')
			expect(email()).toHaveAccessibleDescription('Enter a valid email address.')
			expect(password()).toHaveAccessibleDescription('Enter your password.')
			expect(auth.login).not.toHaveBeenCalled()
		})

		it('rejects a badly formed email without the browser bubble', async () => {
			render(<LoginView />)

			await fill('koushik@', 'secret')
			await submit()

			expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
			expect(screen.queryByText('Enter your password.')).not.toBeInTheDocument()
			expect(screen.getByRole('button', { name: 'Sign in' }).closest('form')).toHaveAttribute(
				'novalidate',
			)
			expect(auth.login).not.toHaveBeenCalled()
		})

		it('focuses Password when only the password is missing, and clears a message on typing', async () => {
			render(<LoginView />)

			await userEvent.type(email(), 'kp@example.com')
			await submit()

			expect(password()).toHaveFocus()

			await userEvent.type(password(), 'x')

			expect(screen.queryByText('Enter your password.')).not.toBeInTheDocument()
			expect(password()).toHaveAttribute('aria-invalid', 'false')
		})
	})

	describe('signing in', () => {
		it('signs in with the typed credentials', async () => {
			render(<LoginView />)

			await fill()
			await submit()

			expect(auth.login).toHaveBeenCalledWith('kp@example.com', 'secret')
			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		})

		it('disables everything, marks the form busy and keeps the values while it runs', async () => {
			let finish: (notice: AuthNotice | null) => void = () => {}
			auth.login.mockReturnValue(new Promise(resolve => (finish = resolve)))
			render(<LoginView />)

			await fill()
			await submit()

			expect(email()).toBeDisabled()
			expect(password()).toBeDisabled()
			expect(googleButton()).toBeDisabled()
			const busy = screen.getByRole('button', { name: 'Signing in…' })
			expect(busy).toBeDisabled()
			expect(busy.closest('form')).toHaveAttribute('aria-busy', 'true')
			expect(screen.getByRole('status')).toHaveTextContent('Checking your details.')
			expect(email()).toHaveValue('kp@example.com')

			finish(null)
			await waitFor(() => expect(email()).toBeEnabled())
		})

		it('shows the refused notice for wrong credentials, keeps the values and focuses Password', async () => {
			auth.login.mockResolvedValue(WRONG)
			render(<LoginView />)

			await fill()
			await submit()

			expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.')
			expect(email()).toHaveValue('kp@example.com')
			expect(password()).toHaveValue('secret')
			await waitFor(() => expect(password()).toHaveFocus())
		})

		it('shows the no access title with its detail and returns focus to Sign in', async () => {
			auth.login.mockResolvedValue({
				kind: 'refused',
				title: 'Your account does not have access to Folio Desk.',
				detail: 'Ask the site owner to give you a role.',
			})
			render(<LoginView />)

			await fill()
			await submit()

			const alert = await screen.findByRole('alert')
			expect(alert).toHaveTextContent('Your account does not have access to Folio Desk.')
			expect(alert).toHaveTextContent('Ask the site owner to give you a role.')
			await waitFor(() => expect(signInButton()).toHaveFocus())
		})

		it('never renders a notice title as a heading', async () => {
			auth.login.mockResolvedValue(WRONG)
			render(<LoginView />)

			await fill()
			await submit()
			await screen.findByRole('alert')

			expect(screen.getAllByRole('heading')).toHaveLength(1)
		})

		it('keeps a notice up when the next submit fails the checks, and clears it when a request is sent', async () => {
			auth.login.mockResolvedValueOnce(WRONG)
			render(<LoginView />)

			await fill()
			await submit()
			await screen.findByRole('alert')

			await userEvent.clear(password())
			await submit()

			expect(screen.getByRole('alert')).toHaveTextContent('Incorrect email or password.')

			await userEvent.type(password(), 'again')
			await submit()

			await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
			expect(auth.login).toHaveBeenCalledTimes(2)
		})
	})

	describe('Google', () => {
		it('shows nothing and enables the form again when the window is closed', async () => {
			render(<LoginView />)

			await userEvent.click(googleButton())

			expect(auth.loginWithGoogle).toHaveBeenCalled()
			await waitFor(() => expect(googleButton()).toBeEnabled())
			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
			await waitFor(() => expect(googleButton()).toHaveFocus())
		})

		it('announces a Google sign in failure', async () => {
			auth.loginWithGoogle.mockResolvedValue({
				kind: 'refused',
				title: 'Your browser blocked the Google window. Allow pop ups for this site and try again.',
			})
			render(<LoginView />)

			await userEvent.click(googleButton())

			expect(await screen.findByRole('alert')).toHaveTextContent('blocked the Google window')
			await waitFor(() => expect(googleButton()).toHaveFocus())
		})
	})

	describe('Try again', () => {
		it('repeats the password attempt with the current values and focuses Sign in', async () => {
			auth.login.mockResolvedValueOnce(UNAVAILABLE)
			render(<LoginView />)

			await fill()
			await submit()
			await screen.findByRole('alert')

			await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

			expect(auth.login).toHaveBeenCalledTimes(2)
			expect(auth.login).toHaveBeenLastCalledWith('kp@example.com', 'secret')
			await waitFor(() => expect(signInButton()).toHaveFocus())
			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		})

		it('checks the fields again before repeating', async () => {
			auth.login.mockResolvedValueOnce(UNAVAILABLE)
			render(<LoginView />)

			await fill()
			await submit()
			await screen.findByRole('alert')
			await userEvent.clear(password())

			await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

			expect(auth.login).toHaveBeenCalledTimes(1)
			expect(screen.getByText('Enter your password.')).toBeInTheDocument()
		})

		it('opens the Google window again after a Google attempt', async () => {
			auth.loginWithGoogle.mockResolvedValueOnce(UNAVAILABLE)
			render(<LoginView />)

			await userEvent.click(googleButton())
			await screen.findByRole('alert')

			await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

			expect(auth.loginWithGoogle).toHaveBeenCalledTimes(2)
		})

		it('runs the session check again when the notice came from startup', async () => {
			auth.notice = UNAVAILABLE
			render(<LoginView />)

			await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

			expect(auth.recheck).toHaveBeenCalled()
			expect(auth.login).not.toHaveBeenCalled()
			await waitFor(() => expect(signInButton()).toHaveFocus())
		})

		it('lists Try again before the fields in the tab order', async () => {
			auth.notice = UNAVAILABLE
			render(<LoginView />)

			await userEvent.tab()
			expect(screen.getByRole('button', { name: 'Try again' })).toHaveFocus()
			await userEvent.tab()
			expect(email()).toHaveFocus()
			await userEvent.tab()
			expect(password()).toHaveFocus()
			await userEvent.tab()
			expect(screen.getByRole('button', { name: 'Show password' })).toHaveFocus()
			await userEvent.tab()
			expect(signInButton()).toHaveFocus()
			await userEvent.tab()
			expect(googleButton()).toHaveFocus()
		})
	})

	describe('notices from the session check', () => {
		const ENDED: AuthNotice = {
			kind: 'ended',
			title: 'You were signed out.',
			detail: 'Session has been revoked or expired.',
		}

		it('shows the ended notice as a calm status with the return line when a page was asked for', () => {
			route.search = 'next=%2Fcontent%2Fprojects'
			auth.notice = ENDED
			render(<LoginView />)

			const status = screen.getByRole('status')
			expect(status).toHaveTextContent('You were signed out.')
			expect(status).toHaveTextContent('Session has been revoked or expired.')
			expect(status).toHaveTextContent('Sign in again to go back to the page you were on.')
			expect(screen.queryByRole('alert')).not.toBeInTheDocument()
		})

		it('leaves out the return line when no page was asked for', () => {
			auth.notice = ENDED
			render(<LoginView />)

			expect(screen.getByRole('status')).not.toHaveTextContent('Sign in again')
		})

		it('shows its own attempt notice before the one from the context', async () => {
			auth.notice = ENDED
			auth.login.mockResolvedValue(WRONG)
			render(<LoginView />)

			await fill()
			await submit()

			expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.')
			expect(screen.queryByText('You were signed out.')).not.toBeInTheDocument()
		})
	})

	it('disables the form while the studio is still checking the saved session', () => {
		auth.loading = true
		render(<LoginView />)

		expect(email()).toBeDisabled()
		expect(googleButton()).toBeDisabled()
	})
})
