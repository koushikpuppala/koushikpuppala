import type { EditorPanelProps } from 'types/components/admin'
import { classNames } from 'utils/classNames'

export const EditorPanel = ({ title, className, children }: EditorPanelProps) => (
	<section
		aria-label={title}
		data-fields
		className={classNames(
			'border-border bg-surface space-y-5 rounded-2xl border p-5 sm:p-6',
			className,
		)}>
		{title && (
			<h2 className='text-foreground font-mono text-xs font-semibold tracking-wide uppercase'>
				{title}
			</h2>
		)}
		{children}
	</section>
)
