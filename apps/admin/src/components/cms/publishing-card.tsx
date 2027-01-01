import type { PublishingCardProps } from 'types/components/admin'
import { Badge } from 'components/ui/badge'
import { formatDateTime } from 'utils/formatDate'

export const PublishingCard = ({
	isPublished,
	updatedAt,
	meta,
	showStatus,
}: PublishingCardProps) => (
	<section
		aria-label='Publishing'
		className='border-border bg-surface space-y-3 rounded-md border p-5'>
		<div className='flex items-center justify-between gap-3'>
			<h2 className='text-foreground text-subheading font-semibold'>Publishing</h2>
			{showStatus && (
				<Badge variant={isPublished ? 'success' : 'outline'}>
					{isPublished ? 'Live' : 'Not live'}
				</Badge>
			)}
		</div>
		<dl className='text-small space-y-1.5'>
			<div className='flex justify-between gap-3'>
				<dt className='text-muted-foreground'>Last saved</dt>
				<dd className='text-foreground'>{updatedAt ? formatDateTime(updatedAt) : 'Never'}</dd>
			</div>
			{meta && (
				<div className='flex justify-between gap-3'>
					<dt className='text-muted-foreground'>Activity</dt>
					<dd className='text-foreground'>{meta}</dd>
				</div>
			)}
		</dl>
	</section>
)
