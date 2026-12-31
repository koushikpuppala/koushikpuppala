import type { ActivityDay, DashboardBlock } from 'types/components/admin'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ActivityChart } from 'components/dashboard/activity-chart'
import { CompletenessCard } from 'components/dashboard/completeness-card'
import { KpiTile } from 'components/dashboard/kpi-tile'

const block = <T,>(
	data: T | null,
	status: DashboardBlock<T>['status'] = 'ready',
): DashboardBlock<T> => ({
	status,
	data,
	error: null,
	refreshing: false,
	reload: vi.fn(),
})

const day = (date: string, changes: number | null, messages: number): ActivityDay => ({
	date,
	label: `Jan ${date.slice(-2)}`,
	changes,
	messages,
})

describe('ActivityChart', () => {
	it('describes the totals and offers the numbers as a table', () => {
		render(<ActivityChart block={block([day('2026-01-01', 2, 1), day('2026-01-02', 0, 3)])} />)

		expect(
			screen.getByRole('img', { name: '2 changes and 4 messages in the last 2 days' }),
		).toBeInTheDocument()
		expect(screen.getByRole('table', { name: 'Activity per day' })).toBeInTheDocument()
	})

	it('shows messages alone when the audit log is closed to the role', () => {
		render(
			<ActivityChart block={block([day('2026-01-01', null, 2), day('2026-01-02', null, 1)])} />,
		)

		expect(screen.getByRole('img', { name: '3 messages in the last 2 days' })).toBeInTheDocument()
		expect(screen.queryByText('Changes')).not.toBeInTheDocument()
	})

	it('says so when nothing happened, and offers a retry on failure', () => {
		const { rerender } = render(<ActivityChart block={block([day('2026-01-01', 0, 0)])} />)

		expect(screen.getByText(/No changes or messages in the last 1 days/)).toBeInTheDocument()

		rerender(<ActivityChart block={block<ActivityDay[]>(null, 'error')} />)

		expect(screen.getByText("Couldn't load activity")).toBeInTheDocument()
		expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
	})
})

describe('CompletenessCard', () => {
	it('shows the share and links the sections still to finish', () => {
		render(
			<CompletenessCard
				block={block([
					{ id: 'home', label: 'Home page', href: '/content/home', done: true },
					{ id: 'about', label: 'About page', href: '/content/about', done: false },
				])}
			/>,
		)

		expect(screen.getByRole('img', { name: '1 of 2 sections published' })).toBeInTheDocument()
		expect(screen.getByRole('link', { name: /About page, not published yet/ })).toHaveAttribute(
			'href',
			'/content/about',
		)
		expect(screen.getByRole('link', { name: /Home page, published/ })).toBeInTheDocument()
	})
})

describe('KpiTile', () => {
	const props = { label: 'Messages', href: '/messages', linkLabel: 'Open inbox' }

	it('shows the value, detail and trend when ready', () => {
		render(<KpiTile {...props} status='ready' value={12} detail='3 unread' trend={[1, 2, 3]} />)

		expect(screen.getByRole('link', { name: 'Messages: Open inbox' })).toHaveAttribute(
			'href',
			'/messages',
		)
		expect(screen.getByText('12')).toBeInTheDocument()
		expect(screen.getByText('3 unread')).toBeInTheDocument()
		expect(screen.getByRole('img', { name: 'Messages over the last 3 days' })).toBeInTheDocument()
	})

	it('says unavailable instead of a placeholder number on error', () => {
		render(<KpiTile {...props} status='error' value={null} />)

		expect(screen.getByText('Unavailable')).toBeInTheDocument()
	})
})
