import type { KpiTilesProps } from 'types/components/admin'
import { hasChanges } from 'lib/activity-days'
import { KpiTile } from 'components/dashboard/kpi-tile'

export const KpiTiles = ({ blocks }: KpiTilesProps) => {
	const { projects, contacts, media, audits, activity } = blocks
	const unread = contacts.data?.unread ?? 0
	const share =
		projects.data && projects.data.total > 0
			? Math.round((projects.data.published / projects.data.total) * 100)
			: 0

	return (
		<section aria-label='Studio at a glance'>
			<ul className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
				<KpiTile
					label='Projects'
					status={projects.status}
					value={projects.data?.total ?? null}
					detail={`${projects.data?.published ?? 0} published`}
					href='/content/projects'
					linkLabel='Manage projects'
					share={share}
				/>
				<KpiTile
					label='Messages'
					status={contacts.status}
					value={contacts.data?.total ?? null}
					detail={unread > 0 ? `${unread} unread` : 'All read'}
					emphasis={unread > 0}
					href='/messages'
					linkLabel='Open inbox'
					trend={activity.data?.map(day => day.messages)}
				/>
				<KpiTile
					label='Media'
					status={media.status}
					value={media.data}
					detail='files'
					href='/media'
					linkLabel='Media library'
				/>
				<KpiTile
					label='Changes'
					status={audits.status}
					value={audits.data?.total ?? null}
					detail='logged'
					href='/audit-logs'
					linkLabel='View activity logs'
					trend={
						activity.data && hasChanges(activity.data)
							? activity.data.map(day => day.changes ?? 0)
							: undefined
					}
				/>
			</ul>
		</section>
	)
}
