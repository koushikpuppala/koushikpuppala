import type { DashboardHeroProps } from 'types/components/admin'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from 'ui/button'
import { classNames } from 'utils/classNames'
import { useAuth } from 'lib/auth'
import { buildAttention } from 'lib/dashboard-attention'
import { summaryLine } from 'lib/dashboard-summary'
import { greetingParts } from 'lib/greeting'
import { hideBrokenImage } from 'lib/hide-broken-image'
import { Image as ImageIcon, Plus, RefreshCw } from 'components/icons'
import { AttentionStrip } from 'components/dashboard/attention-strip'

export const DashboardHero = ({ blocks, refreshing, onRefresh }: DashboardHeroProps) => {
	const { user } = useAuth()
	const now = new Date()
	const { greeting, name } = greetingParts(now, user?.displayName, user?.email)
	const attention = buildAttention(blocks)
	const outages = attention.items.filter(item => item.tone === 'destructive')

	return (
		<header className='border-border bg-surface rounded-md border px-5 py-4'>
			<div className='flex flex-wrap items-center justify-between gap-4'>
				<div className='flex min-w-0 items-center gap-4'>
					<div className='bg-surface-strong border-border text-subheading text-foreground relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border font-semibold'>
						{name.charAt(0).toUpperCase()}
						{user?.avatarUrl ? (
							<Image
								src={user.avatarUrl}
								alt=''
								fill
								sizes='48px'
								className='object-cover'
								onError={hideBrokenImage}
							/>
						) : null}
					</div>
					<div className='min-w-0'>
						<h1 className='text-headline text-foreground break-words'>
							{greeting}, {name}
						</h1>
						<p className='text-small text-muted-foreground'>
							{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
							{' · '}
							{summaryLine(attention)}
						</p>
					</div>
				</div>

				<div className='flex flex-wrap items-center gap-2'>
					<Button asChild variant='signal'>
						<Link href='/content/projects?new=1'>
							<Plus aria-hidden />
							New project
						</Link>
					</Button>
					<Button asChild variant='outline'>
						<Link href='/media'>
							<ImageIcon aria-hidden />
							Media
						</Link>
					</Button>
					<Button type='button' variant='outline' disabled={refreshing} onClick={onRefresh}>
						<RefreshCw aria-hidden className={classNames(refreshing && 'animate-spin')} />
						Refresh
					</Button>
				</div>
			</div>

			{outages.length > 0 ? (
				<div className='mt-3'>
					<AttentionStrip state={{ ...attention, items: outages, unavailable: [], clear: false }} />
				</div>
			) : null}
		</header>
	)
}
