import type { ComponentType } from 'react'

import { http, HttpResponse } from 'msw'
import { chooseRowAction } from '../../../test/row-menu'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ProjectsView } from 'components/projects/projects-view'
import { ExperienceView } from 'components/experience/experience-view'
import { EducationView } from 'components/education/education-view'
import { ServicesView } from 'components/services/services-view'
import { SocialsView } from 'components/socials/socials-view'
import { ToastProvider } from 'lib/toast'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const params = vi.hoisted(() => ({ current: new URLSearchParams() }))
const push = vi.hoisted(() => vi.fn())
vi.mock('next/navigation', () => ({
	usePathname: () => '/content',
	useRouter: () => ({ replace: vi.fn(), push }),
	useSearchParams: () => params.current,
}))

type Case = {
	name: string
	View: ComponentType
	base: string
	record: Record<string, unknown>
	label: string
	createLabel: string
	saveLabel: string
	published: boolean
	publishRequest: (id: string) => { method: string; path: string }
	pagePath?: string
}

const collectionPublish = (base: string) => (id: string) => ({
	method: 'PATCH',
	path: `${base}/${id}/publish`,
})

const CASES: Case[] = [
	{
		name: 'projects',
		View: ProjectsView,
		base: '/api/v1/projects',
		label: 'Payments Platform',
		createLabel: 'New Project',
		saveLabel: 'Save Project',
		pagePath: '/content/projects',
		published: true,
		publishRequest: collectionPublish('/api/v1/projects'),
		record: {
			id: 'p1',
			title: 'Payments Platform',
			slug: 'payments',
			subtitle: 'Fintech',
			category: 'Product',
			projectType: 'Professional',
			shortDescription: 'Card issuing and settlement.',
			descriptions: ['Designed the ledger.'],
			caseStudy: 'Long form.',
			technologies: ['NestJS', 'React', 'Redis', 'AWS'],
			tags: ['fintech'],
			featured: true,
			status: 'IN_PROGRESS',
			isPublished: true,
			github: 'https://github.com/ada/payments',
			liveUrl: 'https://payments.example.com',
			thumbnail: { id: 'm1', url: 'https://assets.example.com/p1.webp' },
			sortOrder: 0,
		},
	},
	{
		name: 'experience',
		View: ExperienceView,
		base: '/api/v1/experience',
		label: 'Software Engineer',
		createLabel: 'Add Experience',
		saveLabel: 'Save Experience',
		pagePath: '/content/experience',
		published: false,
		publishRequest: collectionPublish('/api/v1/experience'),
		record: {
			id: 'e1',
			title: 'Software Engineer',
			organization: 'Analytical Co',
			location: 'Remote',
			employmentType: 'FULL_TIME',
			startDate: '2024-01-01T00:00:00.000Z',
			endDate: null,
			isCurrent: true,
			featured: true,
			description: ['Built the platform.'],
			achievements: ['Cut latency by 45%'],
			technologies: ['React'],
			website: 'https://analytical.example.com',
			isPublished: false,
			sortOrder: 0,
		},
	},
	{
		name: 'education',
		View: EducationView,
		base: '/api/v1/education',
		label: 'B.Tech',
		createLabel: 'Add Education',
		saveLabel: 'Save Education',
		pagePath: '/content/education',
		published: true,
		publishRequest: collectionPublish('/api/v1/education'),
		record: {
			id: 'ed1',
			degree: 'B.Tech',
			fieldOfStudy: 'Computer Science',
			university: 'University of London',
			location: 'London',
			startDate: '2019-08-01T00:00:00.000Z',
			endDate: '2023-05-01T00:00:00.000Z',
			isCurrent: false,
			description: ['Graduated with honours.'],
			achievements: ['Dean list'],
			focusAreas: [],
			website: 'https://london.example.edu',
			isPublished: true,
			sortOrder: 0,
		},
	},
	{
		name: 'services',
		View: ServicesView,
		base: '/api/v1/services',
		label: 'Frontend',
		createLabel: 'Add Service',
		saveLabel: 'Save Service',
		published: false,
		publishRequest: collectionPublish('/api/v1/services'),
		record: {
			id: 's1',
			title: 'Frontend',
			description: 'Interfaces people enjoy.',
			features: ['React', 'Next.js'],
			isPublished: false,
			sortOrder: 0,
		},
	},
	{
		name: 'socials',
		View: SocialsView,
		base: '/api/v1/socials',
		label: 'GitHub',
		createLabel: 'Add Channel',
		saveLabel: 'Save Social Link',
		published: true,
		publishRequest: id => ({ method: 'PATCH', path: `/api/v1/socials/${id}` }),
		record: {
			id: 'so1',
			platform: 'GITHUB',
			label: 'GitHub',
			handle: '@ada',
			url: 'https://github.com/ada',
			isVisible: true,
			sortOrder: 0,
		},
	},
]

let requests: Array<{ method: string; path: string; body: unknown }>

const listen = (
	c: Case,
	list: () => Response = () =>
		HttpResponse.json({ result: { items: [c.record], pagination: { total: 1 } } }),
) => {
	requests = []
	server.use(
		http.get(`${API}${c.base}`, list),
		http.all(`${API}${c.base}/*`, async ({ request }) => {
			const body = await request.json().catch(() => null)
			requests.push({ method: request.method, path: new URL(request.url).pathname, body })
			return request.method === 'DELETE'
				? new HttpResponse(null, { status: 204 })
				: HttpResponse.json({ result: c.record, statusCode: 200 })
		}),
		http.post(`${API}${c.base}`, async ({ request }) => {
			requests.push({ method: 'POST', path: c.base, body: await request.json() })
			return HttpResponse.json({ result: c.record, statusCode: 201 }, { status: 201 })
		}),
	)
}

beforeEach(() => {
	params.current = new URLSearchParams()
})

describe.each(CASES)('$name collection', c => {
	const row = async () => (await screen.findByText(c.label)).closest('tr') as HTMLElement

	it('opens the record view when the row is clicked, but not from its controls', async () => {
		listen(c)
		push.mockClear()
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)

		const target = await row()
		await userEvent.click(within(target).getByRole('button', { name: `Actions for ${c.label}` }))
		await userEvent.keyboard('{Escape}')
		expect(push).not.toHaveBeenCalled()

		await userEvent.click(within(target).getByText(c.label))
		expect(push).toHaveBeenLastCalledWith(
			`/view/${c.name === 'socials' ? 'social' : c.name}/${c.record.id}`,
		)
	})

	it('lists the records from the API', async () => {
		listen(c)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)

		expect(await row()).toBeInTheDocument()
	})

	if (c.pagePath) {
		it('opens the full page editor for a record and for a new one', async () => {
			listen(c)
			render(
				<ToastProvider>
					<c.View />
				</ToastProvider>,
			)

			await chooseRowAction(await row(), c.label, 'Edit')
			expect(push).toHaveBeenLastCalledWith(`${c.pagePath}/${c.record.id}`)

			await userEvent.click(
				screen.getAllByRole('button', { name: new RegExp(c.createLabel) })[0] as HTMLElement,
			)
			expect(push).toHaveBeenLastCalledWith(`${c.pagePath}/new`)
			expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
		})
	}

	it.skipIf(Boolean(c.pagePath))(
		'saves an edited record through PATCH with only the field that changed',
		async () => {
			listen(c)
			render(
				<ToastProvider>
					<c.View />
				</ToastProvider>,
			)

			await chooseRowAction(await row(), c.label, 'Edit')
			const dialog = await screen.findByRole('dialog')
			await userEvent.type(within(dialog).getAllByRole('textbox')[0] as HTMLElement, 'x')
			await userEvent.click(within(dialog).getByRole('button', { name: c.saveLabel }))

			await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

			const patch = requests.find(
				request => request.method === 'PATCH' && request.path === `${c.base}/${c.record.id}`,
			)

			expect(Object.keys(patch?.body as object)).toHaveLength(1)
		},
	)

	it.skipIf(Boolean(c.pagePath))('closes without a request when nothing changed', async () => {
		listen(c)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)

		await chooseRowAction(await row(), c.label, 'Edit')
		const dialog = await screen.findByRole('dialog')
		await userEvent.click(within(dialog).getByRole('button', { name: c.saveLabel }))

		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
		expect(requests.filter(request => request.method === 'PATCH')).toEqual([])
	})

	it.skipIf(Boolean(c.pagePath))('opens a blank dialog for a new record', async () => {
		listen(c)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)
		await row()

		await userEvent.click(
			screen.getAllByRole('button', { name: new RegExp(c.createLabel) })[0] as HTMLElement,
		)

		expect(await screen.findByRole('dialog')).toBeInTheDocument()
		expect(screen.getByRole('button', { name: c.saveLabel })).toBeInTheDocument()
	})

	it('publishes or hides a record from its row', async () => {
		listen(c)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)
		const action = c.published ? 'Unpublish' : 'Publish'

		await userEvent.click(within(await row()).getByRole('switch', { name: `${action} ${c.label}` }))

		const expected = c.publishRequest(String(c.record.id))
		await waitFor(() => expect(requests).toContainEqual(expect.objectContaining(expected)))
	})

	it('shows the error when publishing fails', async () => {
		listen(c)
		server.use(
			http.patch(`${API}${c.base}/*`, () =>
				HttpResponse.json({ message: 'Publish refused' }, { status: 409 }),
			),
		)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)
		const action = c.published ? 'Unpublish' : 'Publish'

		await userEvent.click(within(await row()).getByRole('switch', { name: `${action} ${c.label}` }))

		expect(await screen.findByText(/Publish refused/)).toBeInTheDocument()
	})

	it('deletes a record after confirmation', async () => {
		listen(c)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)

		await chooseRowAction(await row(), c.label, 'Delete')
		const confirm = await screen.findByRole('alertdialog')
		await userEvent.click(within(confirm).getByRole('button', { name: /^Delete$/ }))

		await waitFor(() =>
			expect(requests).toContainEqual(
				expect.objectContaining({ method: 'DELETE', path: `${c.base}/${c.record.id}` }),
			),
		)
	})

	it('shows a failed delete once, as a toast', async () => {
		listen(c)
		server.use(
			http.delete(`${API}${c.base}/*`, () =>
				HttpResponse.json({ message: 'Delete refused' }, { status: 409 }),
			),
		)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)

		await chooseRowAction(await row(), c.label, 'Delete')
		const confirm = await screen.findByRole('alertdialog')
		await userEvent.click(within(confirm).getByRole('button', { name: /^Delete$/ }))

		await screen.findByText(/Delete refused/)
		expect(screen.getAllByText(/Delete refused/)).toHaveLength(1)
		expect(await row()).toBeInTheDocument()
	})

	it('sends one request when the row switch is clicked again while it is pending', async () => {
		listen(c)
		let release: () => void = () => undefined
		const gate = new Promise<void>(resolve => {
			release = resolve
		})
		let sent = 0

		server.use(
			http.patch(`${API}${c.base}/*`, async () => {
				sent += 1
				await gate

				return HttpResponse.json({ result: c.record, statusCode: 200 })
			}),
		)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)
		const action = c.published ? 'Unpublish' : 'Publish'
		const toggle = async () =>
			within(await row()).getByRole('switch', { name: `${action} ${c.label}` })

		await userEvent.click(await toggle())
		await waitFor(async () => expect(await toggle()).toBeDisabled())
		await userEvent.click(await toggle())
		release()

		await waitFor(async () => expect(await toggle()).toBeEnabled())
		expect(sent).toBe(1)
	})

	it('shows a list error and loads again on retry', async () => {
		let fail = true
		listen(c, () =>
			fail
				? HttpResponse.json({ message: 'Database unavailable' }, { status: 503 })
				: HttpResponse.json({ result: { items: [c.record], pagination: { total: 1 } } }),
		)
		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)

		expect(await screen.findByText(/Database unavailable/)).toBeInTheDocument()

		fail = false
		await userEvent.click(screen.getByRole('button', { name: /retry/i }))

		expect(await row()).toBeInTheDocument()
	})

	it('sends the status filter from the URL to the API', async () => {
		let query = ''
		listen(c, () => HttpResponse.json({ result: { items: [], pagination: { total: 0 } } }))
		server.use(
			http.get(`${API}${c.base}`, ({ request }) => {
				query = new URL(request.url).search
				return HttpResponse.json({ result: { items: [], pagination: { total: 0 } } })
			}),
		)
		params.current = new URLSearchParams('status=PUBLISHED&search=abc&sort=status&order=desc')

		render(
			<ToastProvider>
				<c.View />
			</ToastProvider>,
		)

		await waitFor(() => expect(query).toContain('search=abc'))
		expect(query).toMatch(/isPublished=true|isVisible=true/)
	})
})
