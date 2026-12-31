import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ToastProvider } from 'lib/toast'
import { EducationEditor } from 'components/education/education-editor'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }))
vi.mock('next/navigation', () => ({
	useParams: () => ({ id: 'r1' }),
	useRouter: () => nav,
}))

const EXISTING = {
	id: 'r1',
	degree: 'B.Tech',
	fieldOfStudy: 'CSE',
	university: 'IIIT',
	location: 'Raichur',
	startDate: '2020-01-01T00:00:00.000Z',
	endDate: null,
	isCurrent: false,
	description: [],
	achievements: [],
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
			<EducationEditor mode={mode} />
		</ToastProvider>,
	)

const bodies: unknown[] = []

beforeEach(() => {
	bodies.length = 0
	for (const fn of Object.values(nav)) fn.mockClear()
	server.use(
		http.get(`${API}/api/v1/education/r1`, () =>
			HttpResponse.json({ result: EXISTING, statusCode: 200 }),
		),
		http.patch(`${API}/api/v1/education/r1`, async ({ request }) => {
			bodies.push(await request.json())
			return HttpResponse.json({ result: EXISTING, statusCode: 200 })
		}),
		http.post(`${API}/api/v1/education`, async ({ request }) => {
			bodies.push(await request.json())
			return HttpResponse.json(
				{ result: { ...EXISTING, id: 'r2' }, statusCode: 201 },
				{ status: 201 },
			)
		}),
	)
})

describe('EducationEditor', () => {
	it('shows what is missing under the fields, focuses the first and sends nothing', async () => {
		mount('create')

		await userEvent.click(screen.getByRole('button', { name: 'Create education' }))

		expect(await screen.findByText('Enter the institution.')).toBeInTheDocument()
		expect(screen.getByLabelText('University / Institution Name')).toHaveFocus()
		expect(screen.getByLabelText('University / Institution Name')).toHaveAttribute(
			'aria-invalid',
			'true',
		)
		expect(bodies).toHaveLength(0)
	})

	it('sends only the changed fields when an existing entry is edited', async () => {
		mount('edit')

		expect(await screen.findByLabelText('Degree')).toHaveValue('B.Tech')
		expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()

		await type('Degree', ' 2')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(bodies).toHaveLength(1))
		expect(bodies[0]).toEqual({ degree: 'B.Tech' + ' 2' })
		await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/content/education'))
	})

	it('shows Not found with a link back when the entry does not exist', async () => {
		server.use(
			http.get(`${API}/api/v1/education/r1`, () =>
				HttpResponse.json({ message: 'Not found' }, { status: 404 }),
			),
		)
		mount('edit')

		expect(await screen.findByRole('heading', { name: 'Not found' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Back to education' })).toHaveAttribute(
			'href',
			'/content/education',
		)
	})

	it('asks before leaving with unsaved changes', async () => {
		mount('edit')
		await screen.findByLabelText('Degree')

		await type('Degree', ' changed')
		await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))

		expect(
			await screen.findByRole('alertdialog', { name: 'Discard unsaved changes?' }),
		).toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Keep editing' }))
		expect(screen.getByLabelText('Degree')).toHaveValue('B.Tech' + ' changed')
	})
})
