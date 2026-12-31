import type { DashboardHeaderProps } from 'types/components/admin'
import Link from 'next/link'
import { Button } from 'ui/button'
import { classNames } from 'utils/classNames'
import { Image as ImageIcon, Plus, RefreshCw } from 'components/icons'

export const DashboardHeader = ({ refreshing, onRefresh }: DashboardHeaderProps) => (
	<header className='flex flex-wrap items-end justify-between gap-4'>
		<div>
			<h1 className='text-headline text-foreground'>Dashboard</h1>
			<p className='text-body text-muted-foreground mt-1'>
				What needs you today, and the state of the studio.
			</p>
		</div>

		<div className='flex flex-wrap items-center gap-2'>
			<Button asChild variant='signal'>
				<Link href='/content/projects'>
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
	</header>
)
