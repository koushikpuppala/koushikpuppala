import type { MediaFieldProps } from 'types/components/admin'
import Image from 'next/image'
import { Button } from 'ui/button'
import { Label } from 'ui/label'
import { classNames } from 'utils/classNames'
import { Image as ImageIcon } from 'components/icons'
import { hideBrokenImage } from 'lib/hide-broken-image'

export const MediaField = ({
	label,
	url,
	alt,
	buttonLabel,
	onPick,
	hint,
	variant = 'compact',
}: MediaFieldProps) => {
	const large = variant === 'large'

	return (
		<div className='space-y-2'>
			<Label
				className={classNames(
					'text-xs',
					large && 'text-muted-foreground block font-mono uppercase',
				)}>
				{label}
			</Label>
			<div className={classNames('flex items-center', large ? 'gap-4' : 'gap-3')}>
				<div
					className={classNames(
						'bg-surface-strong border-border relative grid shrink-0 place-items-center overflow-hidden border',
						large ? 'size-20 rounded-2xl' : 'size-14 rounded-lg',
					)}>
					<ImageIcon
						className={classNames('text-muted-foreground/40 absolute', large ? 'size-6' : 'size-5')}
					/>
					{url ? (
						<Image
							src={url}
							alt={alt}
							fill
							sizes={large ? '80px' : '56px'}
							className='object-cover'
							onError={hideBrokenImage}
						/>
					) : null}
				</div>
				<div className='space-y-2'>
					<Button type='button' variant='outline' size='sm' onClick={onPick}>
						{large && <ImageIcon className='size-3.5' />}
						<span>{buttonLabel}</span>
					</Button>
					{hint && <p className='text-muted-foreground text-caption font-mono'>{hint}</p>}
				</div>
			</div>
		</div>
	)
}
