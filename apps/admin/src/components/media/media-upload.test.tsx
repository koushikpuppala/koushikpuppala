import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ToastProvider } from 'lib/toast'
import { MediaView } from 'components/media/media-view'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const S3 = 'https://bucket.s3.test'

const asset = (n: number) => ({
	id: `m${n}`,
	fileName: `m${n}.png`,
	originalName: `file-${n}.png`,
	url: `https://assets.example.com/m${n}.png`,
	storageKey: `general/m${n}.png`,
	mimeType: 'image/png',
	size: 2048,
	createdAt: '2026-10-01T10:00:00.000Z',
})

const png = (name: string) => new File(['x'], name, { type: 'image/png' })

const list = (items: ReturnType<typeof asset>[], total = items.length) =>
	HttpResponse.json({ result: { items, pagination: { total } }, statusCode: 200 })

// Serves the presign, S3 PUT and confirm steps of one upload; a name in `refuse` fails at S3.
const serveUploads = (refuse: string[] = []) => {
	const confirmed: string[] = []

	server.use(
		http.post(`${API}/api/v1/media/presigned-url`, async ({ request }) => {
			const { originalName } = (await request.json()) as { originalName: string }

			return HttpResponse.json({
				result: { uploadUrl: `${S3}/${originalName}`, storageKey: `general/${originalName}` },
				statusCode: 200,
			})
		}),
		http.put(`${S3}/:name`, ({ params }) =>
			refuse.includes(String(params.name))
				? new HttpResponse(null, { status: 403 })
				: new HttpResponse(null, { status: 200 }),
		),
		http.post(`${API}/api/v1/media/complete`, async ({ request }) => {
			const { originalName, storageKey } = (await request.json()) as {
				originalName: string
				storageKey: string
			}

			confirmed.push(originalName)

			return HttpResponse.json({
				result: {
					id: `new-${originalName}`,
					fileName: originalName,
					url: `https://assets.example.com/${originalName}`,
					storageKey,
				},
				statusCode: 201,
			})
		}),
	)

	return confirmed
}

const mount = () =>
	render(
		<ToastProvider>
			<MediaView />
		</ToastProvider>,
	)

describe('MediaView uploads', () => {
	it('uploads every dropped file and announces each one', async () => {
		const confirmed = serveUploads()
		server.use(
			http.get(`${API}/api/v1/media`, () =>
				list([
					asset(1),
					...confirmed.map((name, index) => ({
						...asset(index + 10),
						originalName: name,
					})),
				]),
			),
		)
		mount()
		await screen.findByRole('button', { name: 'Open details for file-1.png' })

		fireEvent.drop(screen.getByRole('region', { name: 'Media library' }), {
			dataTransfer: { files: [png('first.png'), png('second.png')] },
		})

		expect(await screen.findByText('Uploaded "first.png".')).toBeInTheDocument()
		expect(await screen.findByText('Uploaded "second.png".')).toBeInTheDocument()
		expect(confirmed).toEqual(['first.png', 'second.png'])
		expect(
			await screen.findByRole('button', { name: 'Open details for first.png' }),
		).toBeInTheDocument()
	})

	it('takes several files from the picker', async () => {
		server.use(http.get(`${API}/api/v1/media`, () => list([asset(1)])))
		const confirmed = serveUploads()
		const { container } = mount()
		await screen.findByRole('button', { name: 'Open details for file-1.png' })

		const input = container.querySelector('input[type="file"]') as HTMLInputElement

		expect(input).toHaveAttribute('multiple')
		await userEvent.upload(input, [png('a.png'), png('b.png')])

		expect(await screen.findByText('Uploaded "b.png".')).toBeInTheDocument()
		expect(confirmed).toEqual(['a.png', 'b.png'])
	})

	it('names the file that failed and still uploads the rest', async () => {
		server.use(http.get(`${API}/api/v1/media`, () => list([asset(1)])))
		const confirmed = serveUploads(['bad.png'])
		mount()
		await screen.findByRole('button', { name: 'Open details for file-1.png' })

		fireEvent.drop(screen.getByRole('region', { name: 'Media library' }), {
			dataTransfer: { files: [png('bad.png'), png('good.png')] },
		})

		expect(
			(await screen.findAllByText(/"bad\.png" was not uploaded\. Failed to upload to S3: HTTP 403/))
				.length,
		).toBeGreaterThan(0)
		expect(await screen.findByText('Uploaded "good.png".')).toBeInTheDocument()
		expect(confirmed).toEqual(['good.png'])
	})
})

describe('MediaView paging and search', () => {
	it('appends the next page with Load more and hides the button at the end', async () => {
		const pages: string[] = []

		server.use(
			http.get(`${API}/api/v1/media`, ({ request }) => {
				const page = new URL(request.url).searchParams.get('page') ?? '1'

				pages.push(page)

				return page === '2' ? list([asset(3)], 3) : list([asset(1), asset(2)], 3)
			}),
		)
		mount()
		await screen.findByRole('button', { name: 'Open details for file-1.png' })

		await userEvent.click(screen.getByRole('button', { name: 'Load more' }))

		expect(
			await screen.findByRole('button', { name: 'Open details for file-3.png' }),
		).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Open details for file-1.png' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
		expect(pages).toEqual(['1', '2'])
	})

	it('searches in the API after the pause in typing', async () => {
		const searches: Array<string | null> = []

		server.use(
			http.get(`${API}/api/v1/media`, ({ request }) => {
				const term = new URL(request.url).searchParams.get('search')

				searches.push(term)

				return term ? list([asset(2)]) : list([asset(1), asset(2)])
			}),
		)
		mount()
		await screen.findByRole('button', { name: 'Open details for file-1.png' })

		await userEvent.type(screen.getByPlaceholderText(/Search assets/), 'file-2')

		await waitFor(() => expect(searches).toContain('file-2'))
		await waitFor(() =>
			expect(
				screen.queryByRole('button', { name: 'Open details for file-1.png' }),
			).not.toBeInTheDocument(),
		)
	})
})
