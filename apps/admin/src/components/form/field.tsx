import type { FieldProps } from 'types/components/admin'
import { Label } from 'ui/label'
import { classNames } from 'utils/classNames'

// One label style and one gap for every form, so rows of fields line up. The row is a fixed height
// so a required star never pushes its input lower than the field next to it.
export const Field = ({ id, label, required, error, className, children }: FieldProps) => (
	<div className={classNames('space-y-2', className)}>
		<div className='flex h-5 items-center gap-0.5'>
			<Label htmlFor={id} className='text-small'>
				{label}
			</Label>
			{required && (
				<span aria-hidden='true' className='text-destructive text-small'>
					*
				</span>
			)}
		</div>
		{children}
		{error && (
			<p id={id ? `${id}-error` : undefined} className='text-destructive text-xs'>
				{error}
			</p>
		)}
	</div>
)
