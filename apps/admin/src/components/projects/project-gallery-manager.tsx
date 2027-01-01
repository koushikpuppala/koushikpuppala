'use client'

import type { GalleryThumbProps, ProjectGalleryManagerProps } from 'types/components/admin'
import type { PickedMedia, PublishedProjectGalleryItem } from 'types/models'
import { useState } from 'react'
import Image from 'next/image'
import { ArrowDown, ArrowUp, Image as ImageIcon, Plus, Trash2 } from 'components/icons'
import { Button } from 'ui/button'
import { IconButton } from 'ui/icon-button'
import { Input } from 'ui/input'
import { Label } from 'ui/label'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { MediaPickerModal } from 'components/cms/media-picker-modal'
import { hideBrokenImage } from 'lib/hide-broken-image'
import { useToast } from 'lib/toast'
import { projectsActions } from 'actions/projects'

const byOrder = (items: PublishedProjectGalleryItem[]) =>
	[...items].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))

const urlOf = (item: PublishedProjectGalleryItem) => item.media?.url || item.url || null

const nameOf = (item: PublishedProjectGalleryItem, index: number) =>
	item.title || item.media?.fileName || `image ${index + 1}`

const Thumb = ({ url, alt }: GalleryThumbProps) => (
	<div className='bg-surface-strong border-border relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-md border'>
		<ImageIcon className='text-muted-foreground/40 absolute size-5' />
		{url ? (
			<Image
				src={url}
				alt={alt}
				fill
				sizes='64px'
				className='object-cover'
				onError={hideBrokenImage}
			/>
		) : null}
	</div>
)

export const ProjectGalleryManager = ({ projectId, cover, items }: ProjectGalleryManagerProps) => {
	const { notify } = useToast()
	const [list, setList] = useState(() => byOrder(items))
	const [picking, setPicking] = useState(false)
	const [removing, setRemoving] = useState<PublishedProjectGalleryItem | null>(null)
	const [busy, setBusy] = useState(false)

	const fail = (message: string | null) => notify('error', message ?? 'The gallery was not saved.')

	const add = async (media: PickedMedia) => {
		if (list.some(item => item.mediaId === media.id))
			return fail('That image is already in the gallery.')

		const order = list.reduce((max, item) => Math.max(max, item.sortOrder ?? 0), 0) + 1
		const res = await projectsActions.addGalleryMedia(projectId, {
			mediaId: media.id,
			sortOrder: order,
		})

		if (res.error || !res.data) return fail(res.error)

		const saved = res.data

		setList(prev => byOrder([...prev, saved]))
		notify('success', 'Added to the gallery.')
	}

	const saveText = async (
		item: PublishedProjectGalleryItem,
		field: 'caption' | 'altText',
		value: string,
	) => {
		if (!item.mediaId || (item[field] ?? '') === value) return

		const res = await projectsActions.updateGalleryMedia(projectId, item.mediaId, {
			[field]: value,
		})

		if (res.error) return fail(res.error)

		setList(prev => prev.map(row => (row.id === item.id ? { ...row, [field]: value } : row)))
	}

	const move = async (index: number, step: -1 | 1) => {
		const target = index + step

		if (target < 0 || target >= list.length || busy) return

		const next = [...list]
		const [moved] = next.splice(index, 1)

		if (!moved) return

		next.splice(target, 0, moved)

		// Renumber from 1 so entries that all started at 0 get a stable order.
		const renumbered = next.map((item, i) => ({ ...item, sortOrder: i + 1 }))
		const changed = renumbered.filter(
			(item, i) => item.mediaId && item.sortOrder !== next[i]?.sortOrder,
		)

		setBusy(true)

		const results = await Promise.all(
			changed.map(item =>
				item.mediaId
					? projectsActions.updateGalleryMedia(projectId, item.mediaId, {
							sortOrder: item.sortOrder,
						})
					: null,
			),
		)

		setBusy(false)

		const failed = results.find(res => res?.error)

		if (failed) return fail(failed.error)

		setList(renumbered)
	}

	const remove = async () => {
		if (!removing?.mediaId) return

		const res = await projectsActions.removeGalleryMedia(projectId, removing.mediaId)

		if (res.error) throw new Error(res.error)

		setList(prev => prev.filter(item => item.id !== removing.id))
		notify('success', 'Removed from the gallery.')
	}

	return (
		<section
			aria-labelledby='project-gallery-heading'
			className='border-border space-y-3 border-t pt-4'>
			<div className='flex items-start justify-between gap-4'>
				<div>
					<h3 id='project-gallery-heading' className='text-subheading font-medium'>
						Gallery
					</h3>
					<p className='text-muted-foreground text-caption'>
						Extra images for the project page. The cover is always shown first.
					</p>
				</div>
				<Button type='button' variant='outline' size='sm' onClick={() => setPicking(true)}>
					<Plus className='size-3.5' /> Add image
				</Button>
			</div>

			<ul className='space-y-2'>
				<li className='border-border bg-surface flex items-center gap-3 rounded-md border p-2'>
					<Thumb url={cover} alt='Cover' />
					<div>
						<p className='text-body font-medium'>Cover (default)</p>
						<p className='text-muted-foreground text-caption'>
							Change it with the cover and hero images above.
						</p>
					</div>
				</li>

				{list.map((item, index) => {
					const name = nameOf(item, index)

					return (
						<li
							key={item.id}
							className='border-border bg-surface flex items-center gap-3 rounded-md border p-2'>
							<Thumb url={urlOf(item)} alt={name} />
							<div className='grid min-w-0 flex-1 gap-2 sm:grid-cols-2'>
								<div className='space-y-1'>
									<Label htmlFor={`gallery-caption-${item.id}`} className='text-caption'>
										Caption
									</Label>
									<Input
										id={`gallery-caption-${item.id}`}
										aria-label={`Caption for ${name}`}
										defaultValue={item.caption ?? ''}
										onBlur={e => saveText(item, 'caption', e.target.value)}
									/>
								</div>
								<div className='space-y-1'>
									<Label htmlFor={`gallery-alt-${item.id}`} className='text-caption'>
										Alt text
									</Label>
									<Input
										id={`gallery-alt-${item.id}`}
										aria-label={`Alt text for ${name}`}
										defaultValue={item.altText ?? ''}
										onBlur={e => saveText(item, 'altText', e.target.value)}
									/>
								</div>
							</div>
							<div className='flex shrink-0 items-center'>
								<IconButton
									aria-label={`Move ${name} up`}
									disabled={index === 0 || busy}
									onClick={() => move(index, -1)}>
									<ArrowUp />
								</IconButton>
								<IconButton
									aria-label={`Move ${name} down`}
									disabled={index === list.length - 1 || busy}
									onClick={() => move(index, 1)}>
									<ArrowDown />
								</IconButton>
								<IconButton
									variant='danger'
									aria-label={`Remove ${name}`}
									onClick={() => setRemoving(item)}>
									<Trash2 />
								</IconButton>
							</div>
						</li>
					)
				})}
			</ul>

			<MediaPickerModal
				open={picking}
				onOpenChange={setPicking}
				title='Add a gallery image'
				onSelect={add}
			/>
			<ConfirmDialog
				open={removing !== null}
				onOpenChange={open => {
					if (!open) setRemoving(null)
				}}
				title='Remove from the gallery?'
				description='The image stays in the media library; it is only taken off this project.'
				confirmLabel='Remove image'
				onConfirm={remove}
			/>
		</section>
	)
}
