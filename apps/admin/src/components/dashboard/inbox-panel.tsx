import type { BadgeVariant, InboxPanelProps } from 'types/components/admin'
import Link from 'next/link'
import { SkeletonText } from 'ui/skeleton'
import { formatDate } from 'utils/formatDate'
import { formatRelativeTime } from 'utils/formatRelativeTime'
import { Inbox } from 'components/icons'
import { Badge } from 'components/ui/badge'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'

const PRIORITY: Record<string, BadgeVariant> = { URGENT: 'destructive', HIGH: 'warning' }

export const InboxPanel = ({ inbox, contacts }: InboxPanelProps) => {
	const waiting = inbox.data ?? []
	const latest = contacts.data?.recent.slice(0, 3) ?? []
	const unread = contacts.data?.unread ?? waiting.length

	return (
		<DashboardPanel
			title='Inbox'
			icon={<Inbox aria-hidden className='size-4' />}
			action={
				<Link
					href='/messages'
					className='text-small text-signal-ink h-control-md focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink inline-flex items-center hover:underline'>
					{unread > 0 ? `Open inbox (${unread} unread)` : 'Open inbox'}
				</Link>
			}
			status={inbox.status}
			refreshing={inbox.refreshing}
			errorLabel="Couldn't load messages"
			onRetry={inbox.reload}
			skeleton={<SkeletonText lines={4} />}>
			{waiting.length ? (
				<ul className='divide-border -my-2 divide-y'>
					{waiting.map(message => (
						<li key={message.id}>
							<Link
								href={`/messages?id=${message.id}`}
								className='min-h-row hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink flex items-center justify-between gap-3 rounded-md px-2 py-2'>
								<div className='min-w-0'>
									<div className='flex items-center gap-2'>
										<span className='text-body text-foreground truncate font-medium'>
											{message.name}
										</span>
										{PRIORITY[message.priority] ? (
											<Badge variant={PRIORITY[message.priority]}>{message.priority}</Badge>
										) : null}
									</div>
									<p className='text-small text-muted-foreground truncate'>{message.subject}</p>
								</div>
								<span className='text-caption text-signal-ink shrink-0'>
									Waiting {formatRelativeTime(message.createdAt).replace(' ago', '')}
								</span>
							</Link>
						</li>
					))}
				</ul>
			) : (
				<div className='space-y-2'>
					<p className='text-body text-foreground font-medium'>Inbox is clear</p>
					{latest.length ? (
						<ul className='divide-border -mb-2 divide-y'>
							{latest.map(message => (
								<li key={message.id}>
									<Link
										href={`/messages?id=${message.id}`}
										className='min-h-row hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink text-small text-muted-foreground flex items-center justify-between gap-3 rounded-md px-2'>
										<span className='truncate'>
											{message.name}: {message.subject}
										</span>
										<span className='text-caption shrink-0'>{formatDate(message.createdAt)}</span>
									</Link>
								</li>
							))}
						</ul>
					) : (
						<p className='text-small text-muted-foreground'>No messages yet</p>
					)}
				</div>
			)}
		</DashboardPanel>
	)
}
