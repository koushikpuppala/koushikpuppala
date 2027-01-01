'use client'

import { viewPath } from 'lib/view-path'
import { useRouter } from 'next/navigation'
import type {
	CollectionColumn,
	ExperienceRow as Experience,
	ListQueryOptions,
} from 'types/components/admin'
import { Briefcase } from 'components/icons'
import { Badge } from 'components/ui/badge'
import { CollectionManager } from 'components/cms/collection-manager'
import { toPublishState } from 'lib/publish-state'
import { useCollectionView } from 'lib/use-collection-view'
import { publishFilter } from 'lib/list-query'
import { experienceActions } from 'actions/experience'

const DEFAULT_SORT = { id: 'dates', desc: true }

const LIST_OPTIONS: ListQueryOptions = {
	sort: { role: 'title', dates: 'startDate', status: 'isPublished' },
	filters: { status: publishFilter },
}

export const ExperienceView = () => {
	const router = useRouter()
	const { manager } = useCollectionView({
		list: experienceActions.list,
		listOptions: LIST_OPTIONS,
		toRow: item => ({ ...item, status: toPublishState(item.isPublished) }),
		save: experienceActions.save,
		remove: experienceActions.remove,
		togglePublish: row => experienceActions.togglePublish(row.id),
	})

	const columns: CollectionColumn<Experience>[] = [
		{
			key: 'role',
			phone: 'primary',
			sortable: true,
			header: 'Role & Organization',
			render: exp => (
				<div className='flex items-center gap-3'>
					<div className='bg-surface-strong border-border grid size-9 shrink-0 place-items-center rounded-md border'>
						<Briefcase className='text-signal-ink size-4' />
					</div>
					<div>
						<p className='text-foreground font-semibold'>{exp.title}</p>
						<p className='text-muted-foreground text-xs'>
							{exp.organization} • {exp.location}
						</p>
					</div>
				</div>
			),
		},
		{
			key: 'dates',
			phone: 'secondary',
			sortable: true,
			header: 'Duration',
			render: exp => (
				<span className='text-muted-foreground font-mono text-xs'>
					{exp.startDate
						? new Date(exp.startDate).toLocaleDateString('en-US', {
								month: 'short',
								year: 'numeric',
							})
						: ''}{' '}
					—{' '}
					{exp.isCurrent
						? 'Present'
						: exp.endDate
							? new Date(exp.endDate).toLocaleDateString('en-US', {
									month: 'short',
									year: 'numeric',
								})
							: 'N/A'}
				</span>
			),
		},
		{
			key: 'status',
			phone: 'status',
			sortable: true,
			header: 'Status',
			render: exp => (
				<Badge variant={exp.status === 'PUBLISHED' ? 'success' : 'warning'}>{exp.status}</Badge>
			),
		},
	]

	return (
		<div>
			<CollectionManager
				{...manager}
				viewHref={item => viewPath('experience', item.id)}
				title='Experience Timeline'
				description='Manage professional career trajectory, engineering positions, and key technical achievements.'
				columns={columns}
				onCreate={() => router.push('/content/experience/new')}
				onEdit={row => router.push(`/content/experience/${row.id}`)}
				defaultSort={DEFAULT_SORT}
				createLabel='Add Experience'
			/>
		</div>
	)
}
