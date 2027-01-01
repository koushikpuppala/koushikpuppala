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
			className='border-border bg-surface hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink group flex h-full items-center justify-between gap-3 rounded-md border px-4 py-3 transition-colors'>
			<div className='min-w-0 space-y-0.5'>
				<span className='text-small text-muted-foreground flex items-center gap-1'>
					{label}
					<ArrowUpRight
						aria-hidden
						className='group-hover:text-signal-ink size-3 transition-colors'
					/>
				</span>
				<span className='text-headline text-foreground block font-semibold tabular-nums'>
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
						'text-caption block',
						emphasis ? 'text-signal-ink font-medium' : 'text-muted-foreground',
					)}>
					{status === 'ready' ? detail : null}
				</span>
			</div>

			{status === 'ready' && trend && trend.length > 1 ? (
				<div className='w-20 shrink-0'>
					<Sparkline values={trend} label={`${label} over the last ${trend.length} days`} />
				</div>
			) : null}

			{status === 'ready' && share !== undefined ? (
				<div aria-hidden className='bg-border h-1.5 w-16 shrink-0 overflow-hidden rounded-full'>
					<div className='bg-signal h-full rounded-full' style={{ width: `${share}%` }} />
				</div>
			) : null}
		</Link>
	</li>
)
