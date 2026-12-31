import type { FreshnessPanelProps } from 'types/components/admin'
import Link from 'next/link'
import { SkeletonText } from 'ui/skeleton'
import { classNames } from 'utils/classNames'
import { formatRelativeTime } from 'utils/formatRelativeTime'
import { Clock } from 'components/icons'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'
import { isStale } from 'lib/dashboard-freshness'

export const FreshnessPanel = ({ block }: FreshnessPanelProps) => {
	const now = new Date()

	return (
		<DashboardPanel
			title='Content freshness'
			icon={<Clock aria-hidden className='size-4' />}
			status={block.status}
			refreshing={block.refreshing}
			errorLabel="Couldn't load content dates"
			onRetry={block.reload}
			skeleton={<SkeletonText lines={4} />}>
			<ul className='divide-border -my-2 divide-y'>
				{block.data?.map(item => {
					const stale = isStale(item.updatedAt, now)

					return (
						<li key={item.id}>
							<Link
								href={item.href}
								className='min-h-row hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink flex items-center justify-between gap-3 rounded-md px-2 py-2'>
								<span className='text-body text-foreground truncate'>{item.label}</span>
								<span
									className={classNames(
										'text-caption shrink-0',
										stale ? 'text-warning-ink font-medium' : 'text-muted-foreground',
									)}>
									{item.updatedAt ? formatRelativeTime(item.updatedAt) : 'Not written yet'}
								</span>
							</Link>
						</li>
					)
				})}
			</ul>
			<p className='text-caption text-muted-foreground mt-3'>
				Amber means not touched for 6 months or more.
			</p>
		</DashboardPanel>
	)
}
