import type { AttentionItem, AttentionStripProps } from 'types/components/admin'
import Link from 'next/link'
import { classNames } from 'utils/classNames'
import { Skeleton } from 'ui/skeleton'

const DOT: Record<AttentionItem['tone'], string> = {
	signal: 'bg-signal',
	destructive: 'bg-destructive',
}

const SOURCE_LABEL = { contacts: 'Messages', drafts: 'Drafts' } as const

export const AttentionStrip = ({ state }: AttentionStripProps) => (
	<section aria-label='Needs your attention'>
		<ul className='flex flex-wrap items-center gap-2'>
			{state.items.map(item => (
				<li key={item.id}>
					<Link
						href={item.href}
						className='border-border bg-background hover:bg-accent focus-ring:outline-2 focus-ring:outline-offset-2 focus-ring:outline-signal-ink text-small text-foreground h-control-md inline-flex items-center gap-2 rounded-full border px-4 font-medium tabular-nums'>
						<span
							aria-hidden
							className={classNames('size-2 shrink-0 rounded-full', DOT[item.tone])}
						/>
						{item.count === undefined ? item.label : `${item.count} ${item.label}`}
					</Link>
				</li>
			))}

			{Array.from({ length: state.loading }, (_, i) => (
				<li key={`loading-${i}`}>
					<Skeleton className='h-control-md w-40 rounded-full' />
				</li>
			))}

			{state.unavailable.map(source => (
				<li key={source} className='text-small text-muted-foreground px-2'>
					{SOURCE_LABEL[source]} unavailable
				</li>
			))}

			{state.clear && (
				<li className='text-small text-muted-foreground'>
					<span className='text-foreground font-medium'>Nothing needs your attention</span>
					<span className='block sm:ml-2 sm:inline'>
						Messages are read, projects are published and every service is up.
					</span>
				</li>
			)}
		</ul>
	</section>
)
