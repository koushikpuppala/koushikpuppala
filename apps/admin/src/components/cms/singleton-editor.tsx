'use client'

import type {
	EditorErrorProps,
	PublishButtonProps,
	SingletonEditorProps,
} from 'types/components/admin'
import { EyeOff, Globe, RefreshCw, ShieldCheck } from 'components/icons'
import { Button } from 'ui/button'
import { Badge } from 'components/ui/badge'
import { LoadingRegion } from 'ui/skeleton'
import { FormFieldsSkeleton } from 'components/skeletons'
import { useLeaveGuard } from 'lib/use-leave-guard'
import { Notice } from 'components/cms/notice'
import { SaveBar } from 'components/cms/save-bar'
import { ConfirmDialog } from 'components/cms/confirm-dialog'

const PublishButton = ({
	isPublished,
	publishing,
	isDirty,
	disabled,
	onClick,
}: PublishButtonProps) => {
	const Icon = publishing ? RefreshCw : isPublished ? EyeOff : Globe

	return (
		<Button
			type='button'
			variant='outline'
			onClick={onClick}
			disabled={disabled}
			title={isDirty ? 'Save your changes before publishing' : undefined}>
			<Icon className={publishing ? 'size-4 animate-spin' : 'size-4'} />
			<span>{isPublished ? 'Unpublish' : 'Publish'}</span>
		</Button>
	)
}

const EditorError = ({ error, onRetry }: EditorErrorProps) => (
	<div className='border-destructive/30 bg-destructive/10 text-destructive flex items-center justify-between rounded-xl border p-4 font-mono text-xs'>
		<div className='flex items-center gap-2'>
			<span className='font-semibold'>API Error:</span>
			<span>{error}</span>
		</div>
		{onRetry && (
			<Button type='button' variant='outline' size='sm' onClick={onRetry} className='h-7 text-xs'>
				<RefreshCw className='mr-1 size-3' />
				<span>Retry</span>
			</Button>
		)}
	</div>
)

export const SingletonEditor = ({
	title,
	description,
	isDirty = false,
	loading = false,
	skeleton,
	saving = false,
	error = null,
	onRetry,
	onSave,
	onDiscard,
	updatedAt = null,
	notice = null,
	isPublished = false,
	onTogglePublish,
	publishing = false,
	canPublish = true,
	children,
}: SingletonEditorProps) => {
	const guard = useLeaveGuard(isDirty)

	return (
		<div className='w-full space-y-4'>
			<div className='border-border relative flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between'>
				<div>
					<div className='flex items-center gap-3'>
						<h1 className='font-display text-foreground text-2xl font-bold tracking-tight'>
							{title}
						</h1>
						{onTogglePublish && !loading && canPublish && (
							<Badge variant={isPublished ? 'success' : 'outline'}>
								{isPublished ? 'Published' : 'Draft'}
							</Badge>
						)}
					</div>
					{description && <p className='text-muted-foreground mt-1 text-sm'>{description}</p>}
				</div>

				<div className='flex items-center gap-2.5'>
					{onTogglePublish && (
						<PublishButton
							isPublished={isPublished}
							publishing={publishing}
							isDirty={isDirty}
							disabled={!canPublish || isDirty || loading || saving || publishing}
							onClick={onTogglePublish}
						/>
					)}
				</div>
			</div>

			{error && !loading && <EditorError error={error} onRetry={onRetry} />}

			<Notice message={notice} />

			{loading ? (
				<LoadingRegion label={title}>
					<div className='border-border bg-surface space-y-4 rounded-2xl border p-4 sm:p-5'>
						{skeleton ?? <FormFieldsSkeleton rows={[2, 'tall', 2]} />}
					</div>
				</LoadingRegion>
			) : (
				<div className='grid items-start gap-4 lg:grid-cols-2'>{children}</div>
			)}

			{isDirty && !loading && (
				<SaveBar
					updatedAt={updatedAt}
					saving={saving}
					onDiscard={onDiscard ?? (() => undefined)}
					onSave={onSave}
				/>
			)}

			<ConfirmDialog
				open={guard.confirmOpen}
				onOpenChange={open => !open && guard.stay()}
				title='Discard unsaved changes?'
				description='You have changes that are not saved. If you leave now they are lost.'
				confirmLabel='Discard changes'
				cancelLabel='Keep editing'
				onConfirm={guard.leave}
			/>

			<div className='text-muted-foreground flex items-center gap-2 px-1 font-mono text-xs'>
				<ShieldCheck className='text-signal-ink size-3.5 shrink-0' />
				<span>
					All mutations are verified by NestJS API and persisted to PostgreSQL audit trail.
				</span>
			</div>
		</div>
	)
}
