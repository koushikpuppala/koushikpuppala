import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ToastProvider } from 'lib/toast'
import { MediaView } from 'components/media/media-view'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const asset = {
	id: 'm1',
	fileName: 'm1.png',
	originalName: 'hero.png',
	url: 'https://assets.example.com/m1.png',
	storageKey: 'general/m1.png',
	mimeType: 'image/png',
	size: 2048,
	altText: 'A hero',
	createdAt: '2026-10-01T10:00:00.000Z',
}

const serve = () =>
	server.use(
		http.get(`${API}/api/v1/media`, () =>
			HttpResponse.json({ result: { items: [asset], pagination: { total: 1 } }, statusCode: 200 }),
		),
	)

const mount = () =>
	render(
		<ToastProvider>
			<MediaView />
		</ToastProvider>,
	)

describe('MediaView side panel', () => {
	it('opens the file in a side panel and saves a new name and alt text', async () => {
		serve()
		let body: unknown
		server.use(
			http.patch(`${API}/api/v1/media/m1`, async ({ request }) => {
				body = await request.json()
				return HttpResponse.json({ result: asset, statusCode: 200 })
			}),
		)
		mount()

		await userEvent.click(await screen.findByRole('button', { name: 'Open details for hero.png' }))
		const name = await screen.findByLabelText('File name')
		expect(name).toHaveValue('hero.png')
		expect(screen.getByLabelText('Alt text')).toHaveValue('A hero')

		await userEvent.clear(name)
		await userEvent.click(name)
		await userEvent.paste('banner.png')
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))

		await waitFor(() => expect(body).toEqual({ originalName: 'banner.png', altText: 'A hero' }))
		expect(await screen.findByText('Saved "banner.png".')).toBeInTheDocument()
	})

	it('asks before closing with changes and shows an error under an empty name', async () => {
		serve()
		mount()

		await userEvent.click(await screen.findByRole('button', { name: 'Open details for hero.png' }))
		const name = await screen.findByLabelText('File name')
		await userEvent.clear(name)
		await userEvent.click(screen.getByRole('button', { name: 'Save changes' }))
		expect(await screen.findByText('Enter a file name.')).toBeInTheDocument()

		await userEvent.click(screen.getByRole('button', { name: 'Close' }))
		expect(
			await screen.findByRole('alertdialog', { name: 'Discard unsaved changes?' }),
		).toBeInTheDocument()
	})

	it('asks on browser Back while the panel has unsaved changes', async () => {
		serve()
		mount()

		await userEvent.click(await screen.findByRole('button', { name: 'Open details for hero.png' }))
		await userEvent.type(await screen.findByLabelText('Alt text'), ' x')

		act(() => {
			window.dispatchEvent(new PopStateEvent('popstate'))
		})

		expect(
			await screen.findByRole('alertdialog', { name: 'Discard unsaved changes?' }),
		).toBeInTheDocument()
	})

	it('names the file in the delete confirm and shows the API message when it is in use', async () => {
		serve()
		server.use(
			http.delete(`${API}/api/v1/media/m1`, () =>
				HttpResponse.json({ message: 'This file is still used by a project' }, { status: 409 }),
			),
		)
		mount()

		await userEvent.click(await screen.findByRole('button', { name: 'Open details for hero.png' }))
		await userEvent.click(await screen.findByRole('button', { name: 'Delete' }))
		const confirm = await screen.findByRole('alertdialog', { name: 'Delete "hero.png"?' })
		await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))

		expect(
			(await screen.findAllByText('This file is still used by a project')).length,
		).toBeGreaterThan(0)
	})

	it('shows the drop target while files are dragged over the library', async () => {
		serve()
		const { container } = mount()
		await screen.findByRole('button', { name: 'Open details for hero.png' })

		fireEvent.dragOver(container.firstElementChild as Element)

		expect(screen.getByText('Drop files to upload')).toBeInTheDocument()
	})
})
