import type { EditorPanelProps } from 'types/components/admin'
import { classNames } from 'utils/classNames'

export const EditorPanel = ({ title, description, className, children }: EditorPanelProps) => (
	<section
		aria-label={title}
		data-fields
		className={classNames(
			'border-border bg-surface space-y-5 rounded-md border p-5 sm:p-6',
			className,
		)}>
		{title && (
			<div className='space-y-1'>
				<h2 className='text-foreground text-subheading font-semibold'>{title}</h2>
				{description && <p className='text-muted-foreground text-small'>{description}</p>}
			</div>
		)}
		{children}
	</section>
)
