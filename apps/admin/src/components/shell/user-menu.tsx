import type { UserMenuProps } from 'types/components/admin'

export const UserMenu = ({ user }: UserMenuProps) => (
	<div className='border-border bg-surface text-foreground flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-xs'>
		<span className='bg-signal text-caption grid size-6 place-items-center rounded-full font-mono font-bold text-white'>
			{user?.displayName?.[0] || 'K'}
		</span>
		<span className='hidden max-w-30 truncate font-medium sm:inline'>
			{user?.displayName || 'Koushik'}
		</span>
	</div>
)
