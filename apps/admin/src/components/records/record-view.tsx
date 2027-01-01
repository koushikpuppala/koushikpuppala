'use client'

import type { RecordViewProps, SearchRecord } from 'types/components/admin'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { ArrowLeft, Pencil, Trash2 } from 'components/icons'
import { Button } from 'ui/button'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { EditorNotFound } from 'components/cms/editor-page'
import { ErrorBanner } from 'components/ui/error-banner'
import { RecordFieldValue } from 'components/records/record-field-value'
import { EditorSkeleton } from 'components/skeletons'
import { RECORD_VIEWS } from 'lib/record-views'
import { isEmptyValue, valueAt } from 'lib/record-value'
import { useToast } from 'lib/toast'
import { classNames } from 'utils/classNames'

export const RecordView = ({ kind, id }: RecordViewProps) => {
	const config = RECORD_VIEWS[kind]
	const router = useRouter()
	const { notify } = useToast()
	const [record, setRecord] = useState<SearchRecord | null>(null)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState<string | null>(null)
	const [missing, setMissing] = useState(false)
	const [confirming, setConfirming] = useState(false)

	const load = useCallback(async () => {
		setLoading(true)
		setError(null)

		const res = await config.get(id)

		if (res.aborted) return

		if (res.data) setRecord(res.data)
		else if (res.statusCode === 404) setMissing(true)
		else setError(res.error ?? `The ${config.subject} could not be loaded.`)

		setLoading(false)
	}, [config, id])

	useEffect(() => {
		load()
	}, [load])

	const remove = async () => {
		const res = await config.remove(id)

		if (res.error) throw new Error(res.error)

		notify('success', `Deleted "${record ? config.title(record) : config.subject}".`)
		router.push(config.listHref)
	}

	if (loading && !record) return <EditorSkeleton label={config.subject} />

	if (missing)
		return (
			<EditorNotFound
				backHref={config.listHref}
				backLabel={config.listLabel}
				subject={config.subject}
			/>
		)

	const fields = record
		? config.fields.filter(field => {
				const value = valueAt(record, field.key)

				return field.type === 'bool' ? typeof value === 'boolean' : !isEmptyValue(value)
			})
		: []

	return (
		<div className='mx-auto w-full max-w-4xl space-y-6'>
			<header className='space-y-3'>
				<Button asChild variant='ghost' size='sm'>
					<Link href={config.listHref}>
						<ArrowLeft className='size-4' />
						<span>{config.listLabel}</span>
					</Link>
				</Button>
				<div className='flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between'>
					<div className='min-w-0'>
						<h1 className='font-display text-foreground text-2xl font-bold tracking-tight break-words'>
							{record ? config.title(record) : ''}
						</h1>
						<p className='text-muted-foreground mt-1 text-sm break-words'>
							{record ? config.subtitle(record) : ''}
						</p>
					</div>
					{record && (
						<div className='flex shrink-0 items-center gap-2'>
							<Button asChild variant='outline'>
								<Link href={config.editHref(id)}>
									<Pencil className='size-4' />
									<span>Edit</span>
								</Link>
							</Button>
							<Button type='button' variant='destructive' onClick={() => setConfirming(true)}>
								<Trash2 className='size-4' />
								<span>Delete</span>
							</Button>
						</div>
					)}
				</div>
			</header>

			{error && <ErrorBanner message={error} onRetry={load} />}

			{record && (
				<div className='border-border bg-surface rounded-md border p-6 sm:p-8'>
					<dl className='grid gap-x-8 gap-y-6 sm:grid-cols-2'>
						{fields.map(field => (
							<div key={field.key} className={classNames('min-w-0', field.wide && 'sm:col-span-2')}>
								<dt className='text-muted-foreground text-caption mb-1.5 font-medium'>
									{field.label}
								</dt>
								<dd className='text-foreground text-body'>
									<RecordFieldValue field={field} record={record} />
								</dd>
							</div>
						))}
					</dl>
				</div>
			)}

			<ConfirmDialog
				open={confirming}
				onOpenChange={setConfirming}
				title={`Delete this ${config.subject}?`}
				description={`"${record ? config.title(record) : ''}" will be removed for good. This cannot be undone.`}
				confirmLabel='Delete'
				onConfirm={remove}
			/>
		</div>
	)
}
