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
			className='border-border bg-surface-strong dark:bg-surface split:flex hidden min-h-screen flex-col border-r'>
			<div className='flex flex-1 items-center justify-center px-6 py-10'>
				<div className='w-11/12 max-w-xl'>
					<LoginIllustration />
				</div>
			</div>

			<div className='bg-border h-px w-full' />

			<div className='space-y-1 px-10 py-8 xl:px-14'>
				<p className='text-foreground text-title font-semibold'>Folio Desk</p>
				<p className='text-foreground text-subheading font-medium'>
					Your portfolio, managed in one place.
				</p>
				<p className='text-muted-foreground text-body'>
					Edit pages, manage media and read messages for koushikpuppala.com.
				</p>

				<ul className='flex flex-wrap items-center gap-x-6 gap-y-3 pt-5'>
					{POINTS.map(({ label, Icon }) => (
						<li key={label} className='flex items-center gap-2'>
							<Icon aria-hidden className='text-signal-ink size-4 shrink-0' />
							<span className='text-foreground text-body font-medium'>{label}</span>
						</li>
					))}
				</ul>
			</div>
		</aside>
	)
}
