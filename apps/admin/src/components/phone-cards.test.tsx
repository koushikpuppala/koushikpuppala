import { http, HttpResponse } from 'msw'
import { render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { API, server } from '../../test/msw'
import { UsersView } from 'components/users/users-view'
import { AccessRulesView } from 'components/access-rules/access-rules-view'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))
vi.mock('lib/auth', () => ({
	useAuth: () => ({
		user: { id: 'u1', email: 'admin@example.test', displayName: 'Ada', role: 'ADMIN' },
	}),
}))

const ok = (result: unknown, extra = {}) => HttpResponse.json({ result, statusCode: 200, ...extra })

beforeEach(() => {
	vi.stubGlobal('matchMedia', (query: string) => ({
		matches: true,
		media: query,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	}))
})

afterEach(() => vi.unstubAllGlobals())

describe('phone cards', () => {
	it('shows each user as a card with name, state and role instead of a table', async () => {
		server.use(
			http.get(`${API}/api/v1/users`, () =>
				ok(
					{
						items: [
							{
								id: 'u2',
								email: 'grace@example.test',
								name: 'Grace',
								role: 'EDITOR',
								status: 'INACTIVE',
								createdAt: '2026-02-01T00:00:00.000Z',
							},
						],
						pagination: { total: 1 },
						adminCount: 2,
						activeAdminCount: 2,
						editorCount: 1,
						activeCount: 1,
					},
					{},
				),
			),
		)

		render(<UsersView />)

		const name = await screen.findByText('Grace')
		const card = name.closest('div[class*="flex-col"]') as HTMLElement

		expect(screen.queryByRole('table')).not.toBeInTheDocument()
		expect(within(card).getByText('INACTIVE')).toBeInTheDocument()
		expect(within(card).getByText('EDITOR')).toBeInTheDocument()
		expect(
			within(card).getByRole('button', { name: 'Actions for grace@example.test' }),
		).toBeVisible()
	})

	it('shows each access rule as a card with its value, state, action and match type', async () => {
		server.use(
			http.get(`${API}/api/v1/acl-rules`, () =>
				ok({
					items: [
						{
							id: 'r1',
							type: 'CIDR',
							value: '203.0.113.0/24',
							action: 'BLOCK',
							enabled: true,
							priority: 7,
							note: '',
							exceptions: [],
							pathPattern: null,
						},
					],
					pagination: { total: 1 },
				}),
			),
		)

		render(<AccessRulesView />)

		const value = await screen.findByText('203.0.113.0/24')
		const card = value.closest('div[class*="flex-col"]') as HTMLElement

		expect(screen.queryByRole('table')).not.toBeInTheDocument()
		expect(within(card).getByText('Enabled')).toBeInTheDocument()
		expect(within(card).getByText('BLOCK')).toBeInTheDocument()
		expect(within(card).getAllByText('CIDR block').length).toBeGreaterThan(0)
		expect(within(card).queryByText('7')).not.toBeInTheDocument()
	})
})
