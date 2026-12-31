'use client'

import type { EditorNotFoundProps, EditorPageProps } from 'types/components/admin'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { ArrowLeft, RefreshCw, Save } from 'components/icons'
import { Button } from 'ui/button'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { FormError } from 'components/ui/form-error'

export const EditorNotFound = ({ backHref, backLabel, subject }: EditorNotFoundProps) => (
	<div className='border-border bg-surface mx-auto flex max-w-lg flex-col items-center gap-3 rounded-md border p-10 text-center'>
		<h1 className='font-display text-foreground text-2xl font-bold tracking-tight'>Not found</h1>
		<p className='text-muted-foreground text-sm'>
			This {subject} does not exist any more. It may have been deleted.
		</p>
		<Button asChild variant='outline'>
			<Link href={backHref}>{backLabel}</Link>
		</Button>
	</div>
)

export const EditorPage = ({
	title,
	description,
	backHref,
	backLabel,
	dirty,
	canSave,
	saving,
	error = null,
	submitLabel,
	guard,
	onSubmit,
	children,
}: EditorPageProps) => {
	const errorAnchor = useRef<HTMLDivElement>(null)

	useEffect(() => {
		if (error) errorAnchor.current?.scrollIntoView?.({ block: 'nearest' })
	}, [error])

	return (
		<form onSubmit={onSubmit} noValidate className='mx-auto w-full max-w-4xl space-y-6'>
			<header className='space-y-3'>
				<Button type='button' variant='ghost' size='sm' onClick={() => guard.goBack(backHref)}>
					<ArrowLeft className='size-4' />
					<span>{backLabel}</span>
				</Button>
				<div>
					<h1 className='font-display text-foreground text-2xl font-bold tracking-tight'>
						{title}
					</h1>
					<p className='text-muted-foreground mt-1 text-sm'>{description}</p>
				</div>
			</header>

			<div ref={errorAnchor}>
				<FormError message={error} />
			</div>

			<div className='border-border bg-surface space-y-6 rounded-md border p-6 sm:p-8'>
				{children}
			</div>

			<div
				data-glass
				className='border-border bg-surface-strong z-sticky sticky bottom-0 flex items-center justify-between gap-3 rounded-md border p-3 backdrop-blur-md'>
				<p className='text-muted-foreground text-xs' role='status'>
					{dirty ? 'You have unsaved changes.' : ''}
				</p>
				<div className='flex items-center gap-2'>
					<Button type='button' variant='outline' onClick={() => guard.goBack(backHref)}>
						Cancel
					</Button>
					<Button type='submit' variant='signal' disabled={saving || !canSave}>
						{saving ? <RefreshCw className='size-4 animate-spin' /> : <Save className='size-4' />}
						<span>{saving ? 'Saving…' : submitLabel}</span>
					</Button>
				</div>
			</div>

			<ConfirmDialog
				open={guard.confirmOpen}
				onOpenChange={open => !open && guard.stay()}
				title='Discard unsaved changes?'
				description='You have changes that are not saved. If you leave now they are lost.'
				confirmLabel='Discard changes'
				cancelLabel='Keep editing'
				onConfirm={guard.leave}
			/>
		</form>
	)
}
