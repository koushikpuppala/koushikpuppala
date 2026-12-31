import type { MilestonesCardProps } from 'types/components/admin'
import { SkeletonText } from 'ui/skeleton'
import { Badge } from 'components/ui/badge'
import { Trophy } from 'components/icons'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'
import { buildMilestones } from 'lib/dashboard-milestones'

export const MilestonesCard = ({ blocks }: MilestonesCardProps) => {
	const { projects, contacts, audits, since } = blocks
	const sources = [projects, contacts, audits]
	const status = sources.some(block => block.status === 'loading')
		? 'loading'
		: sources.every(block => block.status === 'error')
			? 'error'
			: 'ready'
	const milestones = buildMilestones({
		published: projects.data?.published ?? 0,
		messages: contacts.data?.total ?? 0,
		changes: audits.data?.total ?? 0,
		since: since.data ?? null,
		now: new Date(),
	})

	return (
		<DashboardPanel
			title='Milestones'
			icon={<Trophy aria-hidden className='size-4' />}
			status={status}
			refreshing={sources.some(block => block.refreshing)}
			errorLabel="Couldn't load milestones"
			onRetry={() => {
				for (const block of sources) block.reload()
			}}
			skeleton={<SkeletonText lines={4} />}>
			{milestones.length ? (
				<ul className='space-y-3'>
					{milestones.map(milestone => (
						<li key={milestone.id} className='space-y-1'>
							<Badge variant='signal'>{milestone.label}</Badge>
							<p className='text-caption text-muted-foreground'>{milestone.detail}</p>
						</li>
					))}
				</ul>
			) : (
				<p className='text-small text-muted-foreground py-4'>
					Milestones appear here as your portfolio grows.
				</p>
			)}
		</DashboardPanel>
	)
}
