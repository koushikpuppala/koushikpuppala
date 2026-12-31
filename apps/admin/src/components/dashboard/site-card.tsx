import type { SiteCardProps } from 'types/components/admin'
import Image from 'next/image'
import Link from 'next/link'
import { Button } from 'ui/button'
import { Skeleton } from 'ui/skeleton'
import { formatRelativeTime } from 'utils/formatRelativeTime'
import { ExternalLink, Globe } from 'components/icons'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'
import { hideBrokenImage } from 'lib/hide-broken-image'
import { SITE_URL } from 'constants/site-url'

export const SiteCard = ({ site, projects }: SiteCardProps) => {
	const home = site.data

	return (
		<DashboardPanel
			title='Your site'
			icon={<Globe aria-hidden className='size-4' />}
			status={site.status}
			refreshing={site.refreshing}
			errorLabel="Couldn't load your site"
			onRetry={site.reload}
			skeleton={<Skeleton className='h-28 w-full' />}>
			{home ? (
				<div className='flex items-center gap-4'>
					<div className='bg-surface-strong border-border relative size-20 shrink-0 overflow-hidden rounded-md border'>
						{home.imageUrl ? (
							<Image
								src={home.imageUrl}
								alt=''
								fill
								sizes='80px'
								className='object-cover'
								onError={hideBrokenImage}
							/>
						) : null}
					</div>
					<div className='min-w-0 space-y-1'>
						<p className='text-subheading text-foreground truncate font-semibold'>{home.title}</p>
						{home.subtitle ? (
							<p className='text-small text-muted-foreground truncate'>{home.subtitle}</p>
						) : null}
						<p className='text-caption text-muted-foreground'>
							{home.updatedAt ? `Updated ${formatRelativeTime(home.updatedAt)}` : 'Not updated yet'}
							{projects.data ? ` · ${projects.data.published} projects live` : ''}
						</p>
					</div>
				</div>
			) : (
				<p className='text-small text-muted-foreground py-4'>
					Your home page is empty.{' '}
					<Link href='/content/home' className='text-signal-ink hover:underline'>
						Write it
					</Link>
				</p>
			)}
			<div className='mt-4'>
				<Button asChild variant='outline'>
					<Link href={SITE_URL} target='_blank' rel='noopener noreferrer'>
						<ExternalLink aria-hidden />
						Visit site
					</Link>
				</Button>
			</div>
		</DashboardPanel>
	)
}
