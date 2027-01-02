import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ToastProvider } from 'lib/toast'
import { ProjectEditor } from 'components/projects/project-editor'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }))
vi.mock('next/navigation', () => ({
	useParams: () => ({ id: 'p1' }),
	useRouter: () => nav,
}))

const EXISTING = {
	id: 'p1',
	title: 'Payments Platform',
	slug: 'payments-live',
	subtitle: 'Fintech',
	category: 'Product',
	projectType: 'Professional',
	shortDescription: 'Card issuing.',
	descriptions: ['Ledger'],
	caseStudy: null,
	tags: ['fintech'],
	technologies: ['NestJS'],
	github: null,
	liveUrl: null,
	featured: false,
	status: 'COMPLETED',
	isPublished: false,
}

const type = async (label: string | RegExp, text: string) => {
	await userEvent.click(screen.getByLabelText(label))
	await userEvent.paste(text)
}

const mount = (mode: 'create' | 'edit') =>
	render(
		<ToastProvider>
			<ProjectEditor mode={mode} />
		</ToastProvider>,
	)

const bodies: unknown[] = []

beforeEach(() => {
	bodies.length = 0
	for (const fn of Object.values(nav)) fn.mockClear()
	server.use(
		http.get(`${API}/api/v1/projects/p1`, () =>
			HttpResponse.json({ result: EXISTING, statusCode: 200 }),
		),
		http.post(`${API}/api/v1/projects`, async ({ request }) => {
			bodies.push(await request.json())
			return HttpResponse.json(
				{ result: { ...EXISTING, id: 'p2' }, statusCode: 201 },
				{ status: 201 },
			)
		}),
		http.patch(`${API}/api/v1/projects/p1`, async ({ request }) => {
			bodies.push(await request.json())
			return HttpResponse.json({ result: EXISTING, statusCode: 200 })
		}),
	)
})

describe('ProjectEditor', () => {
	it('creates a project, derives the slug and returns to the list with a notice', async () => {
		mount('create')

		await type('Title', 'Payments Platform!')
		expect(screen.getByLabelText('Slug')).toHaveValue('payments-platform')
		await type('Short Summary', 'Cards for employees.')
		await userEvent.click(screen.getByLabelText('Feature on Homepage'))
		await userEvent.click(screen.getByRole('button', { name: 'Create project' }))

		await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/content/projects'))
		expect(bodies[0]).toMatchObject({
			title: 'Payments Platform!',
			slug: 'payments-platform',
			shortDescription: 'Cards for employees.',
			featured: true,
			isPublished: false,
		})
		expect(await screen.findByText('Created "Payments Platform!".')).toBeInTheDocument()
	})

	it('sends only what was typed, with no invented subtitle or bullets', async () => {
		mount('create')

		await type('Title', 'Bare')
		await userEvent.click(screen.getByRole('button', { name: 'Create project' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toMatchObject({ title: 'Bare', subtitle: '', descriptions: [] })
	})

	it('keeps the public slug when the title of an existing project changes', async () => {
		server.use(
			http.get(`${API}/api/v1/projects/p1`, () =>
				HttpResponse.json({
					result: { ...EXISTING, slug: 'payments-platform' },
					statusCode: 200,
				}),
			),
		)
		mount('edit')

		await screen.findByLabelText('Title')
		await type('Title', ' Plus')

		expect(screen.getByLabelText('Slug')).toHaveValue('payments-platform')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toEqual({ title: 'Payments Platform Plus' })
	})

	it('saves the display order that decides which projects the home page shows first', async () => {
		mount('edit')

		const order = await screen.findByLabelText('Display order (lower comes first)')
		await userEvent.clear(order)
		await userEvent.type(order, '3')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toEqual({ sortOrder: 3 })
	})

	it('shows an error under the title, focuses it and sends nothing', async () => {
		mount('create')

		await userEvent.click(screen.getByRole('button', { name: 'Create project' }))

		expect(await screen.findByText('Enter a title.')).toBeInTheDocument()
		expect(screen.getByLabelText('Title')).toHaveFocus()
		expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true')
		expect(bodies).toHaveLength(0)
	})

	it('keeps every value and shows the server message when the slug is taken', async () => {
		server.use(
			http.post(`${API}/api/v1/projects`, () =>
				HttpResponse.json(
					{ message: "Project with slug 'payments' already exists" },
					{ status: 409 },
				),
			),
		)
		mount('create')

		await type('Title', 'Payments')
		await userEvent.click(screen.getByRole('button', { name: 'Create project' }))

		const alerts = await screen.findAllByRole('alert')
		expect(alerts.some(alert => alert.textContent?.includes('already exists'))).toBe(true)
		expect(screen.getByLabelText('Slug')).toHaveAttribute('aria-invalid', 'true')
		expect(screen.getByLabelText('Title')).toHaveValue('Payments')
		expect(nav.replace).not.toHaveBeenCalled()
	})

	it('sends only the changed fields when an existing project is edited', async () => {
		mount('edit')

		expect(await screen.findByLabelText('Title')).toHaveValue('Payments Platform')
		expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()

		await userEvent.click(screen.getByLabelText('Title'))
		await userEvent.paste(' 2')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toEqual({ title: 'Payments Platform 2' })
		await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/content/projects'))
	})

	it('saves the role shown on the project page', async () => {
		mount('edit')

		expect(await screen.findByLabelText('Your role')).toHaveValue('')

		await type('Your role', 'Primary developer of the web platform')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toEqual({ role: 'Primary developer of the web platform' })
	})

	it('offers the gallery once the project exists, and asks to save first on a new one', async () => {
		const { unmount } = mount('edit')

		expect(await screen.findByRole('heading', { name: 'Gallery' })).toBeInTheDocument()
		unmount()

		mount('create')

		expect(await screen.findByText(/save the project first/i)).toBeInTheDocument()
		expect(screen.queryByRole('heading', { name: 'Gallery' })).not.toBeInTheDocument()
	})

	it('shows Not found with a link back when the project does not exist', async () => {
		server.use(
			http.get(`${API}/api/v1/projects/p1`, () =>
				HttpResponse.json({ message: 'Project not found' }, { status: 404 }),
			),
		)
		mount('edit')

		expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Back to projects' })).toHaveAttribute(
			'href',
			'/content/projects',
		)
	})

	it('asks before leaving with unsaved changes and lets you keep editing', async () => {
		mount('edit')
		await screen.findByLabelText('Title')

		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
		expect(nav.push.mock.calls.length + nav.back.mock.calls.length).toBe(1)
		nav.push.mockClear()
		nav.back.mockClear()

		await type('Title', ' changed')
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

		const dialog = await screen.findByRole('alertdialog', { name: 'Discard unsaved changes?' })
		expect(nav.push).not.toHaveBeenCalled()

		await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
		await waitFor(() => expect(dialog).not.toBeInTheDocument())
		expect(screen.getByLabelText('Title')).toHaveValue('Payments Platform changed')

		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
		await userEvent.click(await screen.findByRole('button', { name: 'Discard changes' }))
		await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
	})
})
