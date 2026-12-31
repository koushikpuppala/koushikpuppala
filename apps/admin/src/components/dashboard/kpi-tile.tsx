import type { KpiTileProps } from 'types/components/admin'
import Link from 'next/link'
import { classNames } from 'utils/classNames'
import { ArrowUpRight } from 'components/icons'
import { StatValueSkeleton } from 'components/skeletons'
import { Sparkline } from 'components/dashboard/sparkline'

export const KpiTile = ({
	label,
	status,
	value,
	detail,
	emphasis,
	href,
	linkLabel,
	trend,
	share,
}: KpiTileProps) => (
	<li>
		<Link
			href={href}
			aria-label={`${label}: ${linkLabel}`}
			className='border-border bg-surface hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink group flex h-full flex-col gap-3 rounded-md border p-6 transition-colors'>
			<div className='flex items-center justify-between'>
				<span className='text-body text-muted-foreground'>{label}</span>
				<ArrowUpRight
					aria-hidden
					className='text-muted-foreground group-hover:text-signal-ink size-4 transition-colors'
				/>
			</div>

			<span className='text-headline text-foreground font-semibold tabular-nums'>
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
					'text-small',
					emphasis ? 'text-signal-ink font-medium' : 'text-muted-foreground',
				)}>
				{status === 'ready' ? detail : null}
			</span>

			{status === 'ready' && trend && trend.length > 1 ? (
				<Sparkline values={trend} label={`${label} over the last ${trend.length} days`} />
			) : null}

			{status === 'ready' && share !== undefined ? (
				<div aria-hidden className='bg-border h-1.5 w-full overflow-hidden rounded-full'>
					<div className='bg-signal h-full rounded-full' style={{ width: `${share}%` }} />
				</div>
			) : null}
		</Link>
	</li>
)
