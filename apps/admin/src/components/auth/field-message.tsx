import type { FieldMessageProps } from 'types/components/admin'
import { AlertCircle } from 'components/icons'

// Never color alone: the message carries an icon and text, and the field points at it with aria-describedby.
export const FieldMessage = ({ id, children }: FieldMessageProps) => {
	return (
		<p id={id} className='text-destructive-ink text-small flex items-center gap-1.5'>
			<AlertCircle aria-hidden className='size-3.5 shrink-0' />
			<span>{children}</span>
		</p>
	)
}
