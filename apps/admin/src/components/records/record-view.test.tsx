import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { RecordView } from 'components/records/record-view'
import { ToastProvider } from 'lib/toast'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({
	usePathname: () => '/view',
	useRouter: () => ({ replace: vi.fn(), push }),
	useSearchParams: () => new URLSearchParams(),
}))

const renderView = (kind: 'projects' | 'users' | 'access-rules', id: string) =>
	render(
		<ToastProvider>
			<RecordView kind={kind} id={id} />
		</ToastProvider>,
	)

describe('RecordView', () => {
	beforeEach(() => push.mockClear())

	it('shows a project read only, with Edit pointing at its editor', async () => {
		server.use(
			http.get(`${API}/api/v1/projects/p1`, () =>
				HttpResponse.json({
					result: {
						id: 'p1',
						title: 'Payments Platform',
						subtitle: 'Fintech',
						slug: 'payments',
						featured: true,
						technologies: ['NestJS', 'Redis'],
						descriptions: ['Designed the ledger.'],
						liveUrl: 'https://payments.example.com',
					},
				}),
			),
		)
		renderView('projects', 'p1')

		expect(await screen.findByRole('heading', { name: 'Payments Platform' })).toBeInTheDocument()
		expect(screen.getByText('Fintech')).toBeInTheDocument()
		expect(screen.getByText('payments')).toBeInTheDocument()
		expect(screen.getByText('NestJS')).toBeInTheDocument()
		expect(screen.getByText('Designed the ledger.')).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'https://payments.example.com' })).toHaveAttribute(
			'rel',
			'noopener noreferrer',
		)
		expect(screen.queryByText('Case study')).not.toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
			'href',
			'/content/projects/p1',
		)
		expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
	})

	it('says the record is gone when the API answers 404', async () => {
		server.use(
			http.get(`${API}/api/v1/users/u9`, () =>
				HttpResponse.json({ message: 'Not found' }, { status: 404 }),
			),
		)
		renderView('users', 'u9')

		expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Back to users' })).toHaveAttribute('href', '/users')
	})

	it('shows an error with a retry when the load fails', async () => {
		let calls = 0
		server.use(
			http.get(`${API}/api/v1/acl-rules/r1`, () => {
				calls += 1

				return calls === 1
					? HttpResponse.json({ message: 'Boom' }, { status: 500 })
					: HttpResponse.json({
							result: { id: 'r1', value: '203.0.113.9', action: 'BLOCK', type: 'IP' },
						})
			}),
		)
		renderView('access-rules', 'r1')

		await userEvent.click(await screen.findByRole('button', { name: 'Retry API Fetch' }))

		expect(await screen.findByRole('heading', { name: '203.0.113.9' })).toBeInTheDocument()
	})

	it('deletes after confirmation and returns to the list', async () => {
		let deleted = false
		server.use(
			http.get(`${API}/api/v1/projects/p1`, () =>
				HttpResponse.json({ result: { id: 'p1', title: 'Payments Platform', slug: 'payments' } }),
			),
			http.delete(`${API}/api/v1/projects/p1`, () => {
				deleted = true

				return HttpResponse.json({ result: {} })
			}),
		)
		renderView('projects', 'p1')

		await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
		const confirm = await screen.findByRole('alertdialog')
		await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))

		await waitFor(() => expect(push).toHaveBeenCalledWith('/content/projects'))
		expect(deleted).toBe(true)
	})
})
