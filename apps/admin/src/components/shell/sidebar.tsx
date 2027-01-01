import type { SidebarProps } from 'types/components/admin'
import Link from 'next/link'
import { LogoMark } from 'ui/logo'
import { LogOut } from 'components/icons'
import { NavLinks } from 'components/shell/nav-links'

export const Sidebar = ({ pathname, onSignOut }: SidebarProps) => (
	<aside
		data-glass
		className='border-border bg-sidebar hidden h-full w-64 shrink-0 flex-col border-r lg:flex'>
		<div className='border-sidebar-border flex h-16 shrink-0 items-center justify-between border-b px-5'>
			<Link href='/' className='group flex items-center gap-2.5'>
				<LogoMark className='size-8 rounded-lg transition-transform group-hover:scale-105' />
				<div>
					<span className='font-display text-foreground block text-sm font-bold tracking-tight'>
						Folio Desk
					</span>
					<span className='text-muted-foreground text-caption block font-mono'>
						admin.koushikpuppala.com
					</span>
				</div>
			</Link>
		</div>

		<NavLinks pathname={pathname} variant='sidebar' />

		<div className='border-sidebar-border shrink-0 border-t p-3'>
			<button
				type='button'
				onClick={onSignOut}
				className='text-destructive hover:bg-destructive/10 focus-ring:ring-2 focus-ring:ring-ring flex w-full cursor-pointer items-center gap-2 rounded-xl p-2 text-xs outline-none'>
				<LogOut className='size-4' />
				<span>Sign out</span>
			</button>
		</div>
	</aside>
)
