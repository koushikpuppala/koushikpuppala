'use client'

import type { FormDialogProps } from 'types/components/admin'
import { useCallback, useRef, useState } from 'react'
import { Button } from 'ui/button'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { useLeaveGuard } from 'lib/use-leave-guard'
import { classNames } from 'utils/classNames'
import { FormError } from 'components/ui/form-error'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from 'components/ui/dialog'

export const FormDialog = ({
	open,
	onOpenChange,
	title,
	description,
	error,
	saving,
	dirty = false,
	submitLabel,
	onSubmit,
	className,
	aside,
	children,
}: FormDialogProps) => {
	const [confirmOpen, setConfirmOpen] = useState(false)
	const guard = useLeaveGuard(open && dirty)

	const latest = useRef({ dirty, saving, onOpenChange })
	latest.current = { dirty, saving, onOpenChange }

	// The dialog re-focuses its first field whenever this handler changes, so it has to stay stable.
	const handleOpenChange = useCallback((next: boolean) => {
		const current = latest.current

		if (next) current.onOpenChange(true)
		else if (current.dirty && !current.saving) setConfirmOpen(true)
		else current.onOpenChange(false)
	}, [])

	const close = () => handleOpenChange(false)

	return (
		<Dialog open={open} onOpenChange={handleOpenChange}>
			<DialogContent
				className={classNames('flex max-h-[85vh] max-w-xl flex-col p-6', className)}
				onClose={close}>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>

				<form onSubmit={onSubmit} noValidate className='flex-1 space-y-4 overflow-y-auto pr-1'>
					<FormError message={error} />

					{children}

					<DialogFooter>
						<Button type='button' variant='outline' onClick={close}>
							Cancel
						</Button>
						<Button type='submit' variant='signal' disabled={saving}>
							{saving ? 'Saving…' : submitLabel}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>

			{aside}

			<ConfirmDialog
				open={confirmOpen}
				onOpenChange={setConfirmOpen}
				title='Discard unsaved changes?'
				description='You have changes that are not saved. If you close now they are lost.'
				confirmLabel='Discard changes'
				cancelLabel='Keep editing'
				onConfirm={() => onOpenChange(false)}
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
		</Dialog>
	)
}
