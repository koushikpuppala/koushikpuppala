'use client'
import { viewPath } from 'lib/view-path'
import Image from 'next/image'
import { useRouter } from 'next/navigation'

import type {
	CollectionColumn,
	ListQueryOptions,
	ProjectRow as Project,
} from 'types/components/admin'
import { FolderKanban } from 'components/icons'
import { Badge } from 'components/ui/badge'
import { CollectionManager } from 'components/cms/collection-manager'
import { toPublishState } from 'lib/publish-state'
import { hideBrokenImage } from 'lib/hide-broken-image'
import { useCollectionView } from 'lib/use-collection-view'
import { publishFilter } from 'lib/list-query'
import { projectsActions } from 'actions/projects'

const LIST_OPTIONS: ListQueryOptions = {
	sort: { status: 'isPublished' },
	filters: { status: publishFilter },
}

export const ProjectsView = () => {
	const router = useRouter()
	const { manager } = useCollectionView({
		list: projectsActions.list,
		listOptions: LIST_OPTIONS,
		toRow: item => ({
			...item,
			lifecycle: item.status,
			status: toPublishState(item.isPublished),
		}),
		save: projectsActions.save,
		remove: projectsActions.remove,
		togglePublish: row => projectsActions.togglePublish(row.id),
	})

	const columns: CollectionColumn<Project>[] = [
		{
			key: 'title',
			phone: 'primary',
			sortable: true,
			header: 'Project Details',
			render: p => (
				<div className='flex items-center gap-3'>
					<div className='bg-surface-strong border-border relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-md border'>
						<FolderKanban className='text-muted-foreground absolute size-4' />
						{p.thumbnail?.url ? (
							<Image
								src={p.thumbnail.url}
								alt={p.title}
								fill
								sizes='40px'
								className='object-cover'
								onError={hideBrokenImage}
							/>
						) : null}
					</div>
					<div className='min-w-0'>
						<div className='flex items-center gap-2'>
							<span className='text-foreground truncate font-semibold'>{p.title}</span>
							{p.featured && <Badge variant='signal'>Featured</Badge>}
						</div>
						<p className='text-muted-foreground truncate text-xs'>/{p.slug}</p>
					</div>
				</div>
			),
		},
		{
			key: 'shortDescription',
			phone: 'hidden',
			header: 'Summary',
			render: p => (
				<p className='text-muted-foreground line-clamp-2 max-w-sm text-sm'>
					{p.shortDescription || 'No summary yet.'}
				</p>
			),
		},
		{
			key: 'technologies',
			phone: 'secondary',
			header: 'Technologies',
			render: p => (
				<div className='flex max-w-xs flex-wrap gap-1'>
					{(p.technologies || []).slice(0, 3).map((t, idx) => (
						<Badge key={idx} variant='secondary' className='text-caption'>
							{t}
						</Badge>
					))}
					{(p.technologies || []).length > 3 && (
						<span className='text-muted-foreground text-caption font-mono'>
							+{(p.technologies || []).length - 3}
						</span>
					)}
				</div>
			),
		},
		{
			key: 'status',
			phone: 'status',
			sortable: true,
			header: 'Status',
			render: p => (
				<div className='flex flex-wrap items-center gap-1.5'>
					<Badge variant={p.status === 'PUBLISHED' ? 'success' : 'warning'}>{p.status}</Badge>
					{p.lifecycle ? <Badge variant='secondary'>{p.lifecycle.replace('_', ' ')}</Badge> : null}
				</div>
			),
		},
	]

	return (
		<div>
			<CollectionManager
				{...manager}
				viewHref={item => viewPath('projects', item.id)}
				title='Projects & Case Studies'
				description='Manage production showcases, case study narratives, technology badges, and deployment links.'
				columns={columns}
				createLabel='New Project'
				onCreate={() => router.push('/content/projects/new')}
				onEdit={project => router.push(`/content/projects/${project.id}`)}
			/>
		</div>
	)
}
