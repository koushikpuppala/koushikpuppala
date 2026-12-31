import type { CompletenessCardProps } from 'types/components/admin'
import Link from 'next/link'
import { SkeletonText } from 'ui/skeleton'
import { classNames } from 'utils/classNames'
import { Check, ChevronRight, CheckCircle2 } from 'components/icons'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'
import { ProgressRing } from 'components/dashboard/progress-ring'
import { completionShare } from 'lib/dashboard-completeness'

export const CompletenessCard = ({ block }: CompletenessCardProps) => {
	const sections = block.data ?? []
	const value = completionShare(sections)
	const done = sections.filter(section => section.done).length

	return (
		<DashboardPanel
			title='Content checklist'
			icon={<CheckCircle2 aria-hidden className='size-4' />}
			status={block.status}
			refreshing={block.refreshing}
			errorLabel="Couldn't load the checklist"
			onRetry={block.reload}
			skeleton={<SkeletonText lines={6} />}>
			<div className='flex items-center gap-4'>
				<ProgressRing value={value} label={`${done} of ${sections.length} sections published`} />
				<p className='text-small text-muted-foreground'>
					{done === sections.length
						? 'Every section is published.'
						: `${done} of ${sections.length} sections are published.`}
				</p>
			</div>
			<ul className='divide-border mt-4 divide-y'>
				{sections.map(section => (
					<li key={section.id}>
						<Link
							href={section.href}
							className='min-h-row hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink text-body flex items-center gap-3 rounded-md px-2'>
							<span
								aria-hidden
								className={classNames(
									'grid size-5 shrink-0 place-items-center rounded-full border',
									section.done
										? 'border-success/40 bg-success/15 text-success-ink'
										: 'border-border text-transparent',
								)}>
								<Check className='size-3' />
							</span>
							<span
								className={classNames(
									'flex-1',
									section.done ? 'text-foreground' : 'text-muted-foreground',
								)}>
								{section.label}
								<span className='sr-only'>
									{section.done ? ', published' : ', not published yet'}
								</span>
							</span>
							{section.done ? null : (
								<ChevronRight aria-hidden className='text-muted-foreground size-4' />
							)}
						</Link>
					</li>
				))}
			</ul>
		</DashboardPanel>
	)
}
