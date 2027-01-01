import type { OpenGraphCardProps } from 'types/components/admin'
import Image from 'next/image'
import { Button } from 'ui/button'
import { EditorPanel } from 'components/cms/editor-panel'

export const OpenGraphCard = ({ form, setField, onPick, fromLibrary }: OpenGraphCardProps) => (
	<EditorPanel title='Social image'>
		<p className='text-muted-foreground text-xs'>
			Shown when the page is shared on social networks (1200x630 recommended). Pick it from the
			media library.
		</p>

		{form.ogImage && !fromLibrary && (
			<p className='text-muted-foreground font-mono text-xs break-all' data-testid='og-readonly'>
				{form.ogImage}
			</p>
		)}

		<div className='flex items-center gap-3'>
			<Button type='button' variant='outline' onClick={onPick}>
				{form.ogImage ? (fromLibrary ? 'Change image' : 'Replace') : 'Choose from media library'}
			</Button>
			{form.ogImage && (
				<Button type='button' variant='ghost' onClick={() => setField('ogImage', '')}>
					Remove
				</Button>
			)}
		</div>

		{form.ogImage && (
			<div className='border-border bg-background relative aspect-1200/630 max-w-md overflow-hidden rounded-md border'>
				<Image src={form.ogImage} alt='OG Preview' fill sizes='448px' className='object-cover' />
			</div>
		)}
	</EditorPanel>
)
