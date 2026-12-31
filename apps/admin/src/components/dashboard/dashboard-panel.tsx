import type { DashboardPanelProps } from 'types/components/admin'
import { useId } from 'react'
import { Button } from 'ui/button'
import { classNames } from 'utils/classNames'

export const DashboardPanel = ({
	title,
	icon,
	fill,
	action,
	footer,
	status,
	refreshing,
	errorLabel,
	onRetry,
	skeleton,
	children,
}: DashboardPanelProps) => {
	const titleId = useId()

	return (
		<section
			aria-labelledby={titleId}
			aria-busy={refreshing}
			className={classNames(
				'border-border bg-surface rounded-md border p-5',
				fill && 'flex flex-1 flex-col',
			)}>
			<header className='border-border flex items-center justify-between gap-3 border-b pb-3'>
				<div className='text-muted-foreground flex items-center gap-2'>
					{icon}
					<h2 id={titleId} className='text-subheading text-foreground'>
						{title}
					</h2>
				</div>
				{action}
			</header>

			<div className={classNames('pt-3', fill && 'flex flex-1 flex-col')}>
				{status === 'loading' ? (
					skeleton
				) : status === 'error' ? (
					<div role='status' className='flex items-center justify-between gap-3'>
						<p className='text-small text-destructive-ink'>{errorLabel}</p>
						<Button type='button' variant='outline' disabled={refreshing} onClick={onRetry}>
							Retry
						</Button>
					</div>
				) : (
					children
				)}
			</div>

			{footer && <div className='mt-4'>{footer}</div>}
		</section>
	)
}
