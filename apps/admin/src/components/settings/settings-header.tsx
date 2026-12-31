import type { SettingsHeaderProps } from 'types/components/admin'
import { Button } from 'ui/button'
import { classNames } from 'utils/classNames'
import { RefreshCw } from 'components/icons'

export const SettingsHeader = ({ refreshing, onRefresh }: SettingsHeaderProps) => (
	<div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
		<div>
			<h1 className='font-display text-foreground text-2xl font-bold tracking-tight'>
				Site Settings & SEO
			</h1>
			<p className='text-muted-foreground text-sm'>
				Search metadata, social cards, canonical URL and indexing for one page at a time.
			</p>
		</div>
		<Button type='button' variant='outline' size='sm' onClick={onRefresh} disabled={refreshing}>
			<RefreshCw className={classNames('mr-1.5 size-4', refreshing && 'animate-spin')} />
			Refresh
		</Button>
	</div>
)
