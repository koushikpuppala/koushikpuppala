import type { ReactNode } from 'react'
import { http, HttpResponse } from 'msw'
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { API, server } from '../../../test/msw'
import { ToastProvider } from 'lib/toast'
import { useMetadataForm } from 'components/settings/use-metadata-form'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const home = {
	id: 'meta-home',
	key: '/',
	type: 'PAGE',
	title: 'Ada Lovelace',
	description: 'Portfolio of Ada.',
	canonicalUrl: '',
	ogImage: '',
	robots: 'index,follow',
	keywords: [],
	isPublished: true,
}

const wrapper = ({ children }: { children: ReactNode }) => <ToastProvider>{children}</ToastProvider>

describe('useMetadataForm', () => {
	it('finishes a reload even when the OpenGraph image lookup starts while it is on its way', async () => {
		let release: () => void = () => undefined
		const gate = new Promise<void>(resolve => {
			release = resolve
		})
		let calls = 0

		server.use(
			http.get(`${API}/api/v1/metadata`, async () => {
				calls += 1

				if (calls > 1) await gate

				return HttpResponse.json({ result: { items: [home], pagination: { total: 1 } } })
			}),
			http.get(`${API}/api/v1/media`, () =>
				HttpResponse.json({
					result: {
						items: [{ id: 'm1', url: 'https://assets.example.com/og.png' }],
						pagination: { total: 1 },
					},
				}),
			),
		)
		const { result } = renderHook(() => useMetadataForm(vi.fn()), { wrapper })

		await waitFor(() => expect(result.current.loading).toBe(false))

		act(() => {
			void result.current.reload()
		})
		await waitFor(() => expect(result.current.loading).toBe(true))

		act(() => result.current.setField('ogImage', 'https://assets.example.com/og.png'))
		await waitFor(() => expect(result.current.ogFromLibrary).toBe(true))

		release()

		await waitFor(() => expect(result.current.loading).toBe(false))
	})
})
