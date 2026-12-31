'use client'

import type { MediaAsset } from 'types/models'
import type { MediaDetailPanelProps } from 'types/components/admin'
import Image from 'next/image'
import { useEffect, useState, type SubmitEvent } from 'react'
import { Trash2 } from 'components/icons'
import { Button } from 'ui/button'
import { Input } from 'ui/input'
import { Field } from 'components/form/field'
import { FormError, errorMessage } from 'components/ui/form-error'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from 'components/ui/dialog'
import { mediaActions } from 'actions/media'
import { useToast } from 'lib/toast'
import { useLeaveGuard } from 'lib/use-leave-guard'

export const MediaDetailPanel = ({ media, onClose, onSaved, onDelete }: MediaDetailPanelProps) => {
	const { notify } = useToast()
	const [name, setName] = useState('')
	const [alt, setAlt] = useState('')
	const [saving, setSaving] = useState(false)
	const [error, setError] = useState<string | null>(null)
	const [nameError, setNameError] = useState<string | undefined>()
	const [confirmClose, setConfirmClose] = useState(false)

	const shownName = media?.originalName || media?.fileName || ''

	useEffect(() => {
		setName(shownName)
		setAlt(media?.altText ?? '')
		setError(null)
		setNameError(undefined)
	}, [media?.id])

	const dirty = Boolean(media) && (name !== shownName || alt !== (media?.altText ?? ''))

	const guard = useLeaveGuard(dirty)

	const requestClose = () => (dirty ? setConfirmClose(true) : onClose())

	const submit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault()

		if (!media) return

		if (!name.trim()) {
			setNameError('Enter a file name.')
			document.getElementById('media-name')?.focus()
			return
		}

		setSaving(true)
		setError(null)

		try {
			const res = await mediaActions.update<MediaAsset>(media.id, {
				originalName: name.trim(),
				altText: alt,
			})

			if (res.error || !res.data) {
				setError(res.error ?? 'The file could not be saved.')
				return
			}

			notify('success', `Saved "${name.trim()}".`)
			onSaved({ ...media, originalName: name.trim(), altText: alt })
			onClose()
		} catch (err) {
			setError(errorMessage(err))
		} finally {
			setSaving(false)
		}
	}

	return (
		<>
			<Dialog open={Boolean(media)} onOpenChange={next => !next && requestClose()} side>
				<DialogContent
					aria-label='Media details'
					className='h-full max-w-sm overflow-y-auto rounded-none rounded-l-2xl'
					onClose={requestClose}>
					<DialogHeader>
						<DialogTitle>{shownName}</DialogTitle>
						<DialogDescription>
							Rename the file and describe it for screen readers.
						</DialogDescription>
					</DialogHeader>

					{media?.mimeType?.startsWith('image/') && (
						<div className='bg-surface-strong relative mb-4 aspect-video w-full overflow-hidden rounded-lg'>
							<Image
								src={media.url}
								alt={alt || shownName}
								fill
								sizes='384px'
								className='object-contain'
							/>
						</div>
					)}

					<form onSubmit={submit} noValidate className='space-y-4'>
						<FormError message={error} />
						<Field id='media-name' label='File name' required error={nameError}>
							<Input
								id='media-name'
								value={name}
								onChange={e => {
									setName(e.target.value)
									setNameError(undefined)
								}}
								aria-invalid={Boolean(nameError)}
								aria-describedby={nameError ? 'media-name-error' : undefined}
							/>
						</Field>
						<Field id='media-alt' label='Alt text'>
							<Input
								id='media-alt'
								value={alt}
								onChange={e => setAlt(e.target.value)}
								placeholder='Describe the image'
							/>
						</Field>
						<div className='flex items-center justify-between gap-2 pt-2'>
							<Button type='button' variant='destructive' onClick={() => media && onDelete(media)}>
								<Trash2 className='size-4' />
								<span>Delete</span>
							</Button>
							<Button type='submit' variant='signal' disabled={saving || !dirty}>
								{saving ? 'Saving…' : 'Save changes'}
							</Button>
						</div>
					</form>
				</DialogContent>
			</Dialog>

			<ConfirmDialog
				open={confirmClose}
				onOpenChange={setConfirmClose}
				title='Discard unsaved changes?'
				description='You have changes that are not saved. If you close now they are lost.'
				confirmLabel='Discard changes'
				cancelLabel='Keep editing'
				onConfirm={onClose}
			/>

			<ConfirmDialog
				open={guard.confirmOpen}
				onOpenChange={next => !next && guard.stay()}
				title='Discard unsaved changes?'
				description='You have changes that are not saved. If you leave now they are lost.'
				confirmLabel='Discard changes'
				cancelLabel='Keep editing'
				onConfirm={guard.leave}
			/>
		</>
	)
}
