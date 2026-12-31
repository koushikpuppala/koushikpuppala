import { FolderKanban, Image, Mail } from 'components/icons'
import { LoginIllustration } from 'components/auth/login-illustration'

const POINTS = [
	{ label: 'Pages and projects', Icon: FolderKanban },
	{ label: 'Media and resume', Icon: Image },
	{ label: 'Messages & health', Icon: Mail },
]

export const BrandPanel = () => {
	return (
		<aside
			aria-label='About Folio Desk'
			className='border-border split:flex hidden min-h-0 flex-col border-r'>
			<div className='flex min-h-0 flex-1 items-center justify-center px-6 py-6'>
				<div className='h-full w-11/12 max-w-xl'>
					<LoginIllustration />
				</div>
			</div>

			<div className='bg-border h-px w-full' />

			<div className='space-y-6 px-10 py-8 xl:px-14'>
				<div className='space-y-3'>
					<span aria-hidden className='bg-signal block h-1 w-10 rounded-full' />
					<p className='text-foreground text-headline font-semibold'>Folio Desk</p>
					<p className='text-foreground text-subheading font-medium'>
						Your portfolio, managed in one place.
					</p>
					<p className='text-muted-foreground text-body max-w-md leading-relaxed'>
						Edit pages, manage media and read messages for koushikpuppala.com.
					</p>
				</div>

				<ul className='flex flex-wrap gap-3'>
					{POINTS.map(({ label, Icon }) => (
						<li
							key={label}
							className='border-border bg-surface flex items-center gap-3 rounded-md border px-3 py-2.5'>
							<span className='bg-signal/10 grid size-8 shrink-0 place-items-center rounded-md'>
								<Icon aria-hidden className='text-signal-ink size-4' />
							</span>
							<span className='text-foreground text-body font-medium whitespace-nowrap'>
								{label}
							</span>
						</li>
					))}
				</ul>
			</div>
		</aside>
	)
}
