'use client'

import type { ContactMessage } from 'types/api'
import type { MessageDialogProps } from 'types/components/admin'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Button } from 'ui/button'
import { Mail, Trash2 } from 'components/icons'
import { contactsActions } from 'actions/contacts'
import { useToast } from 'lib/toast'
import { FormError, errorMessage } from 'components/ui/form-error'
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from 'components/ui/dialog'
import { StatusBadge } from 'components/messages/message-badges'
import { MESSAGE_ACTIONS } from 'components/messages/message-options'

const FAILED = 'The status could not be changed.'

const received = (message: ContactMessage | null) =>
	message?.createdAt
		? new Date(message.createdAt).toLocaleString(undefined, {
				dateStyle: 'medium',
				timeStyle: 'short',
			})
		: ''

export const MessageDialog = ({ message, onClose, onSaved, onDelete }: MessageDialogProps) => {
	const { notify } = useToast()
	const [status, setStatus] = useState<ContactMessage['status'] | null>(null)
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState<string | null>(null)

	const current = message ? { ...message, status: status ?? message.status } : null

	useEffect(() => {
		setStatus(null)
		setError(null)
	}, [message])

	const change = async (next: ContactMessage['status']) => {
		if (!current) return

		setBusy(true)
		setError(null)

		try {
			const res = await contactsActions.update<ContactMessage>(current.id, { status: next })

			if (!res.data) throw new Error(res.error || FAILED)

			setStatus(next)
			notify('success', `Marked ${next.toLowerCase()}.`)
			onSaved()
		} catch (err) {
			setError(errorMessage(err, FAILED))
		} finally {
			setBusy(false)
		}
	}

	return (
		<Dialog open={Boolean(message)} onOpenChange={open => !open && onClose()} side>
			<DialogContent
				aria-label='Inquiry'
				className='h-full max-w-md overflow-y-auto rounded-none rounded-l-2xl'
				onClose={onClose}>
				<DialogHeader>
					<DialogTitle>{current?.subject || 'Contact Submission'}</DialogTitle>
					<DialogDescription>{`From ${current?.name} (${current?.email}) • ${received(current)}`}</DialogDescription>
				</DialogHeader>

				{current && (
					<div className='space-y-4 pt-2'>
						<StatusBadge value={current.status} />

						<div className='border-border bg-background space-y-2 rounded-xl border p-4'>
							<p className='text-muted-foreground text-xs font-semibold tracking-wider uppercase'>
								Message
							</p>
							<p className='text-foreground text-sm leading-relaxed whitespace-pre-wrap'>
								{current.message}
							</p>
						</div>

						<FormError message={error} />

						<div className='flex flex-wrap gap-2'>
							{MESSAGE_ACTIONS[current.status].map(action => (
								<Button
									key={action.label}
									type='button'
									variant='outline'
									size='sm'
									disabled={busy}
									onClick={() => change(action.next)}>
									{action.label}
								</Button>
							))}
						</div>

						<div className='border-border flex items-center justify-between border-t pt-4'>
							<Button
								type='button'
								variant='outline'
								size='sm'
								onClick={() => {
									onClose()
									onDelete(current)
								}}
								className='text-destructive hover:bg-destructive/10'>
								<Trash2 className='mr-1.5 size-4' />
								Delete
							</Button>

							{current.email ? (
								<Button asChild type='button' variant='outline' size='sm'>
									<Link
										href={`mailto:${encodeURIComponent(current.email)}?subject=${encodeURIComponent(`Re: ${current.subject || 'Your message'}`)}`}>
										<Mail className='mr-1.5 size-4' />
										Reply
									</Link>
								</Button>
							) : null}
						</div>
					</div>
				)}
			</DialogContent>
		</Dialog>
	)
}
