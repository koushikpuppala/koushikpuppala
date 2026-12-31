import type { LedgerRowProps } from 'types/components/admin'
import Link from 'next/link'
import { classNames } from 'utils/classNames'
import { StatValueSkeleton } from 'components/skeletons'

export const LedgerRow = ({
	label,
	status,
	value,
	detail,
	emphasis,
	href,
	linkLabel,
}: LedgerRowProps) => (
	<li className='min-h-row flex flex-wrap items-center gap-x-4 gap-y-1 py-2'>
		<span className='text-body text-muted-foreground w-32 shrink-0'>{label}</span>
		<span className='text-subheading text-foreground min-w-12 font-semibold tabular-nums'>
			{status === 'loading' ? (
				<StatValueSkeleton />
			) : status === 'ready' && value !== null ? (
				value
			) : (
				<span className='text-small text-muted-foreground font-normal'>Unavailable</span>
			)}
		</span>
		<span
			className={classNames(
				'text-body flex-1',
				emphasis ? 'text-signal-ink font-medium' : 'text-muted-foreground',
			)}>
			{status === 'ready' ? detail : null}
		</span>
		<Link
			href={href}
			className='text-signal-ink text-small h-control-md focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink inline-flex items-center hover:underline'>
			{linkLabel}
		</Link>
	</li>
)
