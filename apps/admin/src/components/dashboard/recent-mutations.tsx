import type { BadgeVariant, RecentMutationsProps } from 'types/components/admin'
import Link from 'next/link'
import { SkeletonText } from 'ui/skeleton'
import { formatRelativeTime } from 'utils/formatRelativeTime'
import { Activity } from 'components/icons'
import { Badge } from 'components/ui/badge'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'

const ACTION_VARIANT: Record<string, BadgeVariant> = {
	DELETE: 'destructive',
	CREATE: 'success',
	PUBLISH: 'success',
}

export const RecentMutations = ({ block }: RecentMutationsProps) => (
	<DashboardPanel
		fill
		title='Recent changes'
		icon={<Activity aria-hidden className='size-4' />}
		action={
			<Link
				href='/audit-logs'
				className='text-small text-signal-ink h-control-md focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink inline-flex items-center hover:underline'>
				View all
			</Link>
		}
		status={block.status}
		refreshing={block.refreshing}
		errorLabel="Couldn't load changes"
		onRetry={block.reload}
		skeleton={<SkeletonText lines={5} />}>
		{block.data?.recent.length ? (
			<ul className='divide-border -my-1 flex flex-1 flex-col divide-y'>
				{block.data.recent.map(audit => (
					<li key={audit.id} className='flex flex-1'>
						<Link
							href='/audit-logs'
							className='hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink min-h-row flex w-full items-center gap-3 rounded-md px-2 py-1.5'>
							<Badge
								variant={ACTION_VARIANT[audit.action] ?? 'secondary'}
								className='w-20 shrink-0 justify-center'>
								{audit.action}
							</Badge>
							<span className='text-body min-w-0 flex-1 truncate'>
								<span className='text-foreground font-medium'>{audit.entity}</span>
								<span className='text-muted-foreground'> by {audit.actor}</span>
							</span>
							<span className='text-caption text-muted-foreground shrink-0 tabular-nums'>
								{formatRelativeTime(audit.createdAt)}
							</span>
						</Link>
					</li>
				))}
			</ul>
		) : (
			<p className='text-small text-muted-foreground py-6 text-center'>No changes yet</p>
		)}
	</DashboardPanel>
)
