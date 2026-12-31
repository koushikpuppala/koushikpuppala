import type { SaveBarProps } from 'types/components/admin'
import { RefreshCw, Save } from 'components/icons'
import { Button } from 'ui/button'
import { formatDateTime } from 'utils/formatDate'

export const SaveBar = ({
	updatedAt,
	saving,
	disabled = false,
	onDiscard,
	onSave,
}: SaveBarProps) => (
	<div
		data-glass
		className='border-border bg-surface-strong z-sticky sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-md border p-3 backdrop-blur-md'>
		<p className='text-muted-foreground text-xs' role='status'>
			Unsaved changes{updatedAt ? `. Last saved ${formatDateTime(updatedAt)}` : ''}
		</p>
		<div className='flex items-center gap-2'>
			<Button type='button' variant='outline' onClick={onDiscard} disabled={saving}>
				Discard
			</Button>
			<Button type='button' variant='signal' onClick={onSave} disabled={saving || disabled}>
				{saving ? <RefreshCw className='size-4 animate-spin' /> : <Save className='size-4' />}
				<span>{saving ? 'Saving…' : 'Save changes'}</span>
			</Button>
		</div>
	</div>
)
