import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ToastProvider } from 'lib/toast'
import { ProjectGalleryManager } from 'components/projects/project-gallery-manager'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const media = (id: string) => ({
	id,
	fileName: `${id}.png`,
	originalName: `${id}.png`,
	url: `https://cdn.test/${id}.png`,
	mimeType: 'image/png',
})

const item = (id: string, order: number) => ({
	id: `g-${id}`,
	mediaId: id,
	sortOrder: order,
	caption: '',
	altText: '',
	media: media(id),
})

const requests: { method: string; path: string; body: unknown }[] = []

const record = async (request: Request) => {
	const text = await request.text()

	requests.push({
		method: request.method,
		path: new URL(request.url).pathname,
		body: text ? JSON.parse(text) : null,
	})
}

const mount = (items = [item('one', 1), item('two', 2)]) =>
	render(
		<ToastProvider>
			<ProjectGalleryManager projectId='p1' cover='https://cdn.test/cover.png' items={items} />
		</ToastProvider>,
	)

const rows = () => screen.getAllByRole('listitem').map(row => row.textContent ?? '')

beforeEach(() => {
	requests.length = 0
	server.use(
		http.get(`${API}/api/v1/media`, () =>
			HttpResponse.json({ result: { items: [media('fresh')], pagination: { total: 1 } } }),
		),
		http.post(`${API}/api/v1/projects/p1/gallery`, async ({ request }) => {
			await record(request.clone())
			const body = (await request.json()) as { mediaId: string; sortOrder: number }

			return HttpResponse.json({
				result: { ...item(body.mediaId, body.sortOrder), id: 'g-new' },
				statusCode: 201,
			})
		}),
		http.patch(`${API}/api/v1/projects/p1/gallery/:mediaId`, async ({ request }) => {
			await record(request.clone())

			return HttpResponse.json({ result: {}, statusCode: 200 })
		}),
		http.delete(`${API}/api/v1/projects/p1/gallery/:mediaId`, async ({ request }) => {
			await record(request.clone())

			return HttpResponse.json({ result: {}, statusCode: 200 })
		}),
	)
})

describe('ProjectGalleryManager', () => {
	it('shows the cover first as the default, then the gallery in order', () => {
		mount([item('two', 2), item('one', 1)])

		const list = rows()

		expect(list[0]).toContain('Cover (default)')
		expect(screen.getByLabelText('Caption for one.png')).toBeInTheDocument()
		expect(screen.getAllByRole('button', { name: /^Remove/ })).toHaveLength(2)
		expect(screen.getAllByRole('button', { name: /^Move .* up$/ })[0]).toBeDisabled()
	})

	it('adds an image from the media library after the last one', async () => {
		mount()

		await userEvent.click(screen.getByRole('button', { name: /add image/i }))

		const dialog = await screen.findByRole('dialog', { name: 'Add a gallery image' })

		await userEvent.click(await within(dialog).findByRole('button', { name: /fresh\.png/ }))
		await userEvent.click(within(dialog).getAllByRole('button').at(-1) as HTMLElement)

		await waitFor(() => expect(screen.getByLabelText('Caption for fresh.png')).toBeInTheDocument())
		expect(requests).toEqual([
			{
				method: 'POST',
				path: '/api/v1/projects/p1/gallery',
				body: { mediaId: 'fresh', sortOrder: 3 },
			},
		])
	})

	it('saves a caption and alt text when the field loses focus', async () => {
		mount()

		await userEvent.type(screen.getByLabelText('Caption for one.png'), 'Stock levels')
		await userEvent.tab()
		await userEvent.type(screen.getByLabelText('Alt text for one.png'), 'Stock screen')
		await userEvent.tab()

		await waitFor(() => expect(requests).toHaveLength(2))
		expect(requests[0]).toMatchObject({
			method: 'PATCH',
			path: '/api/v1/projects/p1/gallery/one',
			body: { caption: 'Stock levels' },
		})
		expect(requests[1]?.body).toEqual({ altText: 'Stock screen' })
	})

	it('moves an image down and renumbers the two that changed', async () => {
		mount()

		await userEvent.click(screen.getByRole('button', { name: 'Move one.png down' }))

		await waitFor(() => expect(requests).toHaveLength(2))
		expect(requests.map(r => [r.path, r.body])).toEqual(
			expect.arrayContaining([
				['/api/v1/projects/p1/gallery/two', { sortOrder: 1 }],
				['/api/v1/projects/p1/gallery/one', { sortOrder: 2 }],
			]),
		)
		await waitFor(() =>
			expect(screen.getByRole('button', { name: 'Move one.png up' })).toBeEnabled(),
		)
		expect(screen.getByRole('button', { name: 'Move two.png up' })).toBeDisabled()
	})

	it('asks before removing, and keeps the cover', async () => {
		mount()

		await userEvent.click(screen.getByRole('button', { name: 'Remove one.png' }))

		const dialog = await screen.findByRole('alertdialog')

		expect(requests).toHaveLength(0)

		await userEvent.click(within(dialog).getByRole('button', { name: 'Remove image' }))

		await waitFor(() =>
			expect(screen.queryByLabelText('Caption for one.png')).not.toBeInTheDocument(),
		)
		expect(requests).toEqual([
			{ method: 'DELETE', path: '/api/v1/projects/p1/gallery/one', body: null },
		])
		expect(rows()[0]).toContain('Cover (default)')
	})

	it('says so and changes nothing when the API refuses', async () => {
		server.use(
			http.post(`${API}/api/v1/projects/p1/gallery`, () =>
				HttpResponse.json({ message: 'Media not found' }, { status: 404 }),
			),
		)
		mount()

		await userEvent.click(screen.getByRole('button', { name: /add image/i }))

		const dialog = await screen.findByRole('dialog', { name: 'Add a gallery image' })

		await userEvent.click(await within(dialog).findByRole('button', { name: /fresh\.png/ }))
		await userEvent.click(within(dialog).getAllByRole('button').at(-1) as HTMLElement)

		expect(await screen.findByText(/media not found/i)).toBeInTheDocument()
		expect(screen.queryByLabelText('Caption for fresh.png')).not.toBeInTheDocument()
	})
})
