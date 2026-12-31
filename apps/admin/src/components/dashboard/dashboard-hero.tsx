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
	const imageUrl = blocks.site.data?.imageUrl ?? user?.avatarUrl ?? null

	return (
		<header className='border-border bg-surface relative overflow-hidden rounded-md border p-6'>
			<div
				aria-hidden
				className='bg-signal/10 pointer-events-none absolute -top-24 -right-16 size-72 rounded-full'
			/>

			<div className='relative flex flex-wrap items-start justify-between gap-6'>
				<div className='flex min-w-0 items-center gap-4'>
					<div className='bg-surface-strong border-border text-subheading text-foreground relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border font-semibold'>
						{name.charAt(0).toUpperCase()}
						{imageUrl ? (
							<Image
								src={imageUrl}
								alt=''
								fill
								sizes='64px'
								className='object-cover'
								onError={hideBrokenImage}
							/>
						) : null}
					</div>
					<div className='min-w-0'>
						<p className='text-small text-muted-foreground'>
							{now.toLocaleDateString('en-US', {
								weekday: 'long',
								month: 'long',
								day: 'numeric',
							})}
						</p>
						<h1 className='text-headline text-foreground break-words'>
							{greeting}, {name}
						</h1>
						<p className='text-body text-muted-foreground mt-1'>{summaryLine(attention)}</p>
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

			<div className='relative mt-5'>
				<AttentionStrip state={attention} />
			</div>
		</header>
	)
}
