import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDashboardBlock } from 'lib/use-dashboard-block'

const replace = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace, push: vi.fn() }) }))
vi.mock('lib/dashboard-loaders', () => ({}))

describe('useDashboardBlock', () => {
	beforeEach(() => replace.mockClear())

	// The signed in person bounces from /login straight back to the dashboard, so a redirect here would
	// repeat the request for ever. An ended session is handled by the session watch instead.
	it.each([401, 403])('shows the error and stays put on a %s', async statusCode => {
		const load = vi.fn(async () => ({ data: null, error: 'Not allowed.', statusCode }))

		const { result } = renderHook(() => useDashboardBlock(load))

		await waitFor(() => expect(result.current.status).toBe('error'))
		expect(result.current.error).toBe('Not allowed.')
		expect(replace).not.toHaveBeenCalled()
		await act(async () => {})
		expect(load).toHaveBeenCalledTimes(1)
	})
})
