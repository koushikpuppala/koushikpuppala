import type { AuthStage } from 'types/auth'
import type { BootStep, StudioBootProps } from 'types/components/admin'

import { Skeleton } from 'ui/skeleton'
import { ADMIN_NAV } from 'constants/navigation'
import { RefreshCw } from 'components/icons'
import { LogoMark } from 'ui/logo'

const STEPS: Partial<Record<AuthStage, BootStep>> = {
	session: { title: 'Looking for your session', step: 1, progress: 25 },
	access: { title: 'Checking your access', step: 2, progress: 60 },
	ready: { title: 'Opening Folio Desk', step: 3, progress: 90 },
}

export const StudioBoot = ({ stage }: StudioBootProps) => {
	const current = STEPS[stage]

	return (
		<div className='text-foreground relative flex h-screen w-screen overflow-hidden'>
			<aside
				className='border-border bg-sidebar hidden h-full w-64 shrink-0 flex-col border-r lg:flex'
				aria-hidden>
				<div className='border-sidebar-border flex h-16 shrink-0 items-center gap-2.5 border-b px-5'>
					<LogoMark className='size-8 rounded-lg' />
					<div className='space-y-1.5'>
						<Skeleton className='h-3 w-24' />
						<Skeleton className='h-2 w-32' />
					</div>
				</div>
				<div className='space-y-6 px-3 py-4'>
					{ADMIN_NAV.map((section, i) => (
						<div key={section.group ?? `group-${i}`} className='space-y-1'>
							{section.group ? <Skeleton className='mx-3 mb-3 h-2 w-24' /> : null}
							{section.items.map(item => (
								<div key={item.href} className='flex items-center gap-3 px-3 py-2'>
									<Skeleton className='size-4 rounded' />
									<Skeleton className='h-3 w-28' />
								</div>
							))}
						</div>
					))}
				</div>
			</aside>

			<div className='flex h-full min-w-0 flex-1 flex-col'>
				<div
					aria-hidden
					className='border-border flex h-16 shrink-0 items-center justify-between border-b px-4 sm:px-6'>
					<Skeleton className='h-3 w-48' />
					<div className='flex items-center gap-2'>
						<Skeleton className='hidden h-8 w-40 rounded-full md:block' />
						<Skeleton className='hidden h-8 w-28 rounded-full sm:block' />
						<Skeleton className='size-8 rounded-full' />
					</div>
				</div>

				<div className='max-w-content mx-auto w-full space-y-6 p-4 sm:p-6 lg:p-8'>
					{current ? (
						<div role='status' aria-live='polite' className='flex items-center gap-3'>
							<RefreshCw
								aria-hidden
								className='text-signal-ink size-5 shrink-0 animate-spin motion-reduce:animate-none'
							/>
							<div>
								<h1 className='text-foreground text-headline'>{current.title}</h1>
								<p className='text-muted-foreground text-small'>Step {current.step} of 3</p>
							</div>
						</div>
					) : (
						<div className='space-y-2.5' aria-hidden>
							<Skeleton className='h-7 w-56' />
							<Skeleton className='h-4 w-80 max-w-full' />
						</div>
					)}
					<div aria-hidden className='grid gap-4 sm:grid-cols-2 lg:grid-cols-4'>
						{['a', 'b', 'c', 'd'].map(key => (
							<Skeleton key={key} className='h-28 rounded-md' />
						))}
					</div>
					<Skeleton aria-hidden className='h-72 rounded-md' />
				</div>
			</div>

			{current ? (
				<div
					role='progressbar'
					aria-label='Opening Folio Desk'
					aria-valuemin={0}
					aria-valuemax={100}
					aria-valuenow={current.progress}
					className='bg-border absolute inset-x-0 top-0 h-1'>
					<div
						className='bg-signal h-full rounded-r-full motion-safe:transition-[width] motion-safe:duration-700'
						style={{ width: `${current.progress}%` }}
					/>
				</div>
			) : null}
		</div>
	)
}
