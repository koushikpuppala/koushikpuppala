import type { FinishListProps } from 'types/components/admin'
import Link from 'next/link'
import { SkeletonText } from 'ui/skeleton'
import { classNames } from 'utils/classNames'
import { CheckCircle2, ChevronRight } from 'components/icons'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'

export const FinishList = ({ block }: FinishListProps) => {
	const state = block.data

	return (
		<DashboardPanel
			title='To finish'
			icon={<CheckCircle2 aria-hidden className='size-4' />}
			status={block.status}
			refreshing={block.refreshing}
			errorLabel="Couldn't load the list"
			onRetry={block.reload}
			skeleton={<SkeletonText lines={4} />}>
			{state?.items.length ? (
				<>
					<ul className='divide-border -my-2 divide-y'>
						{state.items.map(item => (
							<li key={item.id}>
								<Link
									href={item.href}
									className='min-h-row hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink flex items-center gap-3 rounded-md px-2 py-2'>
									<span
										aria-hidden
										className={classNames(
											'size-2 shrink-0 rounded-full',
											item.tone === 'draft' ? 'bg-warning' : 'bg-signal',
										)}
									/>
									<span className='min-w-0 flex-1'>
										<span className='text-body text-foreground block truncate font-medium'>
											{item.label}
										</span>
										<span className='text-caption text-muted-foreground block'>{item.detail}</span>
									</span>
									<ChevronRight aria-hidden className='text-muted-foreground size-4 shrink-0' />
								</Link>
							</li>
						))}
					</ul>
					{state.more > 0 ? (
						<p className='text-caption text-muted-foreground mt-3'>and {state.more} more</p>
					) : null}
				</>
			) : (
				<p className='text-small text-muted-foreground py-2'>
					Everything is published, nothing is left to finish.
				</p>
			)}
		</DashboardPanel>
	)
}
