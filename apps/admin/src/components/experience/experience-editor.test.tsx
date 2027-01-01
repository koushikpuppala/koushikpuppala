import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ToastProvider } from 'lib/toast'
import { ExperienceEditor } from 'components/experience/experience-editor'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }))
vi.mock('next/navigation', () => ({
	useParams: () => ({ id: 'r1' }),
	useRouter: () => nav,
}))

const EXISTING = {
	id: 'r1',
	title: 'Engineer',
	organization: 'Upraised',
	location: 'Remote',
	employmentType: 'FULL_TIME',
	startDate: '2024-01-01T00:00:00.000Z',
	endDate: null,
	isCurrent: true,
	featured: false,
	description: [],
	achievements: [],
	technologies: [],
	website: null,
	isPublished: false,
	sortOrder: 0,
}

const type = async (label: string | RegExp, text: string) => {
	await userEvent.click(screen.getByLabelText(label))
	await userEvent.paste(text)
}

const mount = (mode: 'create' | 'edit') =>
	render(
		<ToastProvider>
			<ExperienceEditor mode={mode} />
		</ToastProvider>,
	)

const bodies: unknown[] = []

beforeEach(() => {
	bodies.length = 0
	for (const fn of Object.values(nav)) fn.mockClear()
	server.use(
		http.get(`${API}/api/v1/experience/r1`, () =>
			HttpResponse.json({ result: EXISTING, statusCode: 200 }),
		),
		http.patch(`${API}/api/v1/experience/r1`, async ({ request }) => {
			bodies.push(await request.json())
			return HttpResponse.json({ result: EXISTING, statusCode: 200 })
		}),
		http.post(`${API}/api/v1/experience`, async ({ request }) => {
			bodies.push(await request.json())
			return HttpResponse.json(
				{ result: { ...EXISTING, id: 'r2' }, statusCode: 201 },
				{ status: 201 },
			)
		}),
	)
})

describe('ExperienceEditor', () => {
	it('shows what is missing under the fields, focuses the first and sends nothing', async () => {
		mount('create')

		await userEvent.click(screen.getByRole('button', { name: 'Create experience' }))

		expect(await screen.findByText('Enter the role title.')).toBeInTheDocument()
		expect(screen.getByLabelText('Role Title')).toHaveFocus()
		expect(screen.getByLabelText('Role Title')).toHaveAttribute('aria-invalid', 'true')
		expect(bodies).toHaveLength(0)
	})

	it('sends only the changed fields when an existing entry is edited', async () => {
		mount('edit')

		expect(await screen.findByLabelText('Role Title')).toHaveValue('Engineer')
		expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()

		await type('Role Title', ' 2')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toEqual({ title: 'Engineer' + ' 2' })
		await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/content/experience'))
	})

	it('saves the display order so a role sorts where it belongs', async () => {
		mount('edit')

		const order = await screen.findByLabelText('Display order (lower comes first)')
		await userEvent.clear(order)
		await userEvent.type(order, '7')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toEqual({ sortOrder: 7 })
	})

	it('shows Not found with a link back when the entry does not exist', async () => {
		server.use(
			http.get(`${API}/api/v1/experience/r1`, () =>
				HttpResponse.json({ message: 'Not found' }, { status: 404 }),
			),
		)
		mount('edit')

		expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Back to experience' })).toHaveAttribute(
			'href',
			'/content/experience',
		)
	})

	it('asks before leaving with unsaved changes', async () => {
		mount('edit')
		await screen.findByLabelText('Role Title')

		await type('Role Title', ' changed')
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

		expect(
			await screen.findByRole('alertdialog', { name: 'Discard unsaved changes?' }),
		).toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
		expect(screen.getByLabelText('Role Title')).toHaveValue('Engineer' + ' changed')
	})
})
