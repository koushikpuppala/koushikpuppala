import { http, HttpResponse } from 'msw'
import { adminFetch } from 'lib/api-client'
import { clearSessionId, writeSessionId } from 'lib/session-cookie'
import { API, server } from '../../test/msw'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getIdToken = vi.fn<() => Promise<string | null>>()
vi.mock('lib/firebase', () => ({ getIdToken: () => getIdToken() }))

describe('adminFetch', () => {
	beforeEach(() => {
		getIdToken.mockResolvedValue('id-token-1')
		clearSessionId()
	})

	it('copies the session cookie into X-Session-Id, and sends none without one', async () => {
		const seen: Array<string | null> = []
		server.use(
			http.get(`${API}/api/v1/auth/me`, ({ request }) => {
				seen.push(request.headers.get('x-session-id'))

				return HttpResponse.json({ result: {}, statusCode: 200 })
			}),
		)

		await adminFetch('/api/v1/auth/me')
		writeSessionId('3f0c6d7e-2a41-4c1c-9d8e-5b2f7a9c1e10')
		await adminFetch('/api/v1/auth/me')

		expect(seen).toEqual([null, '3f0c6d7e-2a41-4c1c-9d8e-5b2f7a9c1e10'])
	})

	it('sends the signed in user token and unwraps the API envelope', async () => {
		let authorization: string | null = null
		server.use(
			http.get(`${API}/api/v1/projects`, ({ request }) => {
				authorization = request.headers.get('authorization')
				return HttpResponse.json({
					result: [{ id: 'p1' }],
					count: 1,
					statusCode: 200,
					message: 'ok',
				})
			}),
		)

		const res = await adminFetch<{ id: string }[]>('/api/v1/projects')

		expect(authorization).toBe('Bearer id-token-1')
		expect(res).toEqual({ data: [{ id: 'p1' }], error: null, count: 1, statusCode: 200 })
	})

	it('sends no Authorization header when nobody is signed in', async () => {
		getIdToken.mockResolvedValue(null)
		let hasAuth = true
		server.use(
			http.get(`${API}/api/v1/auth/me`, ({ request }) => {
				hasAuth = request.headers.has('authorization')
				return HttpResponse.json({ message: 'Authorization header is missing' }, { status: 401 })
			}),
		)

		const res = await adminFetch('/api/v1/auth/me')

		expect(hasAuth).toBe(false)
		expect(res).toMatchObject({
			data: null,
			error: 'Authorization header is missing',
			statusCode: 401,
		})
	})

	it('maps API errors to the server message', async () => {
		server.use(
			http.post(`${API}/api/v1/projects`, () =>
				HttpResponse.json(
					{ error: true, message: 'property status should not exist' },
					{ status: 400 },
				),
			),
		)

		const res = await adminFetch('/api/v1/projects', { method: 'POST', body: '{}' })

		expect(res).toMatchObject({
			data: null,
			error: 'property status should not exist',
			statusCode: 400,
		})
	})

	it('reports a network failure as 503', async () => {
		server.use(http.get(`${API}/api/v1/home`, () => HttpResponse.error()))

		const res = await adminFetch('/api/v1/home')

		expect(res.statusCode).toBe(503)
		expect(res.error).toBeTruthy()
	})
})
