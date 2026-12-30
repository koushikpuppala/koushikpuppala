import type { AttentionItem, AttentionStripProps } from 'types/components/admin'
import Link from 'next/link'
import { classNames } from 'utils/classNames'
import { Skeleton } from 'ui/skeleton'

const DOT: Record<AttentionItem['tone'], string> = {
	signal: 'bg-signal',
	destructive: 'bg-destructive',
}

const SOURCE_LABEL = { contacts: 'Messages', projects: 'Projects' } as const

export const AttentionStrip = ({ state }: AttentionStripProps) => (
	<section
		aria-label='Needs your attention'
		className='border-border bg-surface rounded-lg border px-6 py-4'>
		<h2 className='text-subheading text-foreground'>Needs your attention</h2>

		<ul className='divide-border mt-2 divide-y'>
			{state.items.map(item => (
				<li key={item.id}>
					<Link
						href={item.href}
						className='min-h-row hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink text-body text-foreground flex items-center gap-3 rounded-md px-2 font-medium tabular-nums'>
						<span aria-hidden className={classNames('size-2 shrink-0 rounded-full', DOT[item.tone])} />
						{item.count === undefined ? item.label : `${item.count} ${item.label}`}
					</Link>
				</li>
			))}

			{Array.from({ length: state.loading }, (_, i) => (
				<li key={`loading-${i}`} className='min-h-row flex items-center px-2'>
					<Skeleton className='h-control-sm w-48 rounded-md' />
				</li>
			))}

			{state.unavailable.map(source => (
				<li key={source} className='text-small text-muted-foreground min-h-row flex items-center px-2'>
					{SOURCE_LABEL[source]} unavailable
				</li>
			))}
		</ul>

		{state.clear && (
			<p className='text-body text-foreground mt-2 font-medium'>
				Nothing needs your attention
				<span className='text-small text-muted-foreground block font-normal sm:ml-2 sm:inline'>
					Messages are read, projects are published and every service is up.
				</span>
			</p>
		)}
	</section>
)
