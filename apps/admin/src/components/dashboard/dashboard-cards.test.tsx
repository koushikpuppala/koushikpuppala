import type { ActivityDay, DashboardBlock } from 'types/components/admin'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ActivityChart } from 'components/dashboard/activity-chart'
import { FinishList } from 'components/dashboard/finish-list'
import { FreshnessPanel } from 'components/dashboard/freshness-panel'
import { InboxPanel } from 'components/dashboard/inbox-panel'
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

describe('InboxPanel', () => {
	const contacts = block({ total: 3, unread: 1, recent: [] })

	it('lists unread messages with how long each has waited', () => {
		render(
			<InboxPanel
				contacts={contacts}
				inbox={block([
					{
						id: 'm1',
						name: 'Grace',
						email: 'g@example.test',
						subject: 'Hello',
						status: 'UNREAD',
						priority: 'URGENT',
						createdAt: '2020-01-01T00:00:00.000Z',
					},
				])}
			/>,
		)

		expect(screen.getByRole('link', { name: /Grace/ })).toHaveAttribute('href', '/messages?id=m1')
		expect(screen.getByText('URGENT')).toBeInTheDocument()
		expect(screen.getByText(/^Waiting /)).toBeInTheDocument()
		expect(screen.getByRole('link', { name: 'Open inbox (1 unread)' })).toBeInTheDocument()
	})

	it('says the inbox is clear when nothing is unread', () => {
		render(<InboxPanel contacts={block({ total: 0, unread: 0, recent: [] })} inbox={block([])} />)

		expect(screen.getByText('Inbox is clear')).toBeInTheDocument()
		expect(screen.getByText('No messages yet')).toBeInTheDocument()
	})
})

describe('FinishList', () => {
	it('links each draft and gap to where it is fixed', () => {
		render(
			<FinishList
				block={block({
					more: 2,
					items: [
						{
							id: 'd1',
							label: 'SafeRideX',
							detail: 'Draft project',
							href: '/content/projects?edit=p1',
							tone: 'draft',
						},
						{
							id: 'e1',
							label: 'Add your first skill',
							detail: 'Nothing published yet',
							href: '/content/services?new=1',
							tone: 'empty',
						},
					],
				})}
			/>,
		)

		expect(screen.getByRole('link', { name: /SafeRideX/ })).toHaveAttribute(
			'href',
			'/content/projects?edit=p1',
		)
		expect(screen.getByRole('link', { name: /Add your first skill/ })).toHaveAttribute(
			'href',
			'/content/services?new=1',
		)
		expect(screen.getByText('and 2 more')).toBeInTheDocument()
	})

	it('has nothing to finish when everything is published', () => {
		render(<FinishList block={block({ items: [], more: 0 })} />)

		expect(screen.getByText(/Everything is published/)).toBeInTheDocument()
	})
})

describe('FreshnessPanel', () => {
	it('shows when each piece of content was last updated and when it was never written', () => {
		render(
			<FreshnessPanel
				block={block([
					{
						id: 'home',
						label: 'Home page',
						href: '/content/home',
						updatedAt: '2020-01-01T00:00:00.000Z',
					},
					{ id: 'about', label: 'About page', href: '/content/about', updatedAt: null },
				])}
			/>,
		)

		expect(screen.getByRole('link', { name: /Home page/ })).toHaveAttribute('href', '/content/home')
		expect(screen.getByText('Not written yet')).toBeInTheDocument()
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
