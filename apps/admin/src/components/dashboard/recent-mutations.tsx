import type { RecentMutationsProps } from 'types/components/admin'
import Link from 'next/link'
import { SkeletonText } from 'ui/skeleton'
import { classNames } from 'utils/classNames'
import { formatRelativeTime } from 'utils/formatRelativeTime'
import { groupChanges } from 'lib/dashboard-changes'
import {
	Activity,
	Eye,
	EyeOff,
	LogIn,
	LogOut,
	Pencil,
	Plus,
	Trash2,
	Upload,
} from 'components/icons'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'

const ICONS = {
	CREATE: Plus,
	UPDATE: Pencil,
	DELETE: Trash2,
	PUBLISH: Eye,
	UNPUBLISH: EyeOff,
	UPLOAD: Upload,
	LOGIN: LogIn,
	LOGOUT: LogOut,
}

const TONES: Record<string, string> = {
	CREATE: 'bg-success/15 text-success-ink',
	PUBLISH: 'bg-success/15 text-success-ink',
	DELETE: 'bg-destructive/15 text-destructive-ink',
}

export const RecentMutations = ({ block }: RecentMutationsProps) => {
	const rows = groupChanges(block.data?.recent ?? [], 8)

	return (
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
			{rows.length ? (
				<ul className='divide-border -my-1 flex flex-1 flex-col divide-y'>
					{rows.map(row => {
						const Icon = ICONS[row.action as keyof typeof ICONS] ?? Pencil
						return (
							<li key={row.id} className='flex max-h-16 flex-1'>
								<Link
									href='/audit-logs'
									className='hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink min-h-row flex w-full items-center gap-3 rounded-md px-2 py-2'>
									<span
										aria-hidden
										className={classNames(
											'grid size-8 shrink-0 place-items-center rounded-full',
											TONES[row.action] ?? 'bg-accent text-muted-foreground',
										)}>
										<Icon className='size-4' />
									</span>
									<span className='min-w-0 flex-1'>
										<span className='text-body text-foreground block truncate font-medium'>
											{row.title}
										</span>
										<span className='text-caption text-muted-foreground block truncate'>
											{row.detail}
										</span>
									</span>
									<span className='text-caption text-muted-foreground shrink-0 tabular-nums'>
										{formatRelativeTime(row.createdAt)}
									</span>
								</Link>
							</li>
						)
					})}
				</ul>
			) : (
				<p className='text-small text-muted-foreground py-6 text-center'>No changes yet</p>
			)}
		</DashboardPanel>
	)
}
