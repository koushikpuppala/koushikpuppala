import type { DashboardCardsProps } from 'types/components/admin'
import { LedgerRow } from 'components/dashboard/ledger-row'

export const DashboardCards = ({ blocks }: DashboardCardsProps) => {
	const { projects, contacts, media, audits } = blocks
	const unread = contacts.data?.unread ?? 0

	return (
		<section
			aria-label='Studio at a glance'
			className='border-border bg-surface rounded-md border px-6 py-2'>
			<ul className='divide-border divide-y'>
				<LedgerRow
					label='Projects'
					status={projects.status}
					value={projects.data?.total ?? null}
					detail={`${projects.data?.published ?? 0} published`}
					href='/content/projects'
					linkLabel='Manage projects'
				/>
				<LedgerRow
					label='Messages'
					status={contacts.status}
					value={contacts.data?.total ?? null}
					detail={unread > 0 ? `${unread} unread` : 'All read'}
					emphasis={unread > 0}
					href='/messages'
					linkLabel='Open inbox'
				/>
				<LedgerRow
					label='Media'
					status={media.status}
					value={media.data}
					detail='files'
					href='/media'
					linkLabel='Media library'
				/>
				<LedgerRow
					label='Changes'
					status={audits.status}
					value={audits.data?.total ?? null}
					detail='logged'
					href='/audit-logs'
					linkLabel='View activity logs'
				/>
			</ul>
		</section>
	)
}
