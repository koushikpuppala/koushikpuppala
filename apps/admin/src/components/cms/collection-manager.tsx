'use client'

import type {
	CollectionColumn,
	CollectionItem,
	CollectionManagerProps,
	StatusLabels,
} from 'types/components/admin'
import { useState, useMemo, useRef } from 'react'
import type { DataTableColumnDef, DataTableFilters } from 'types/components'
import { DataTable } from 'ui/designs/data-table'
import { useRouter } from 'next/navigation'
import { Plus } from 'components/icons'
import { Button } from 'ui/button'
import { RowMenu } from 'components/cms/row-menu'
import { guardedNavigate } from 'lib/use-leave-guard'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { Switch } from 'components/ui/switch'
import { useToast } from 'lib/toast'
import { errorMessage } from 'components/ui/form-error'
import { itemLabel } from 'lib/item-label'

const PUBLISH_LABELS: StatusLabels = {
	on: 'Published',
	off: 'Draft',
	turnOn: 'Publish',
	turnOff: 'Unpublish',
}

export const CollectionManager = <T extends CollectionItem>({
	title,
	description,
	items,
	totalCount,
	columns,
	loading = false,
	error = null,
	onRetry,
	onCreate,
	onEdit,
	onDelete,
	onTogglePublish,
	viewHref,
	createLabel = 'Create New',
	actionsExtra,
	statusLabels = PUBLISH_LABELS,
	defaultSort,
}: CollectionManagerProps<T>) => {
	const [deleteItem, setDeleteItem] = useState<T | null>(null)
	const [deleting, setDeleting] = useState(false)
	const [switching, setSwitching] = useState<Record<string, boolean>>({})
	// State lags a render behind a fast second click, so the guard reads a ref.
	const pendingIds = useRef(new Set<string>())
	const { notify } = useToast()
	const router = useRouter()

	const statusFilterOptions: DataTableFilters[] = [
		{
			id: 'status',
			label: 'Status',
			type: 'select',
			options: [
				{ label: 'All Statuses', value: '' },
				{ label: statusLabels.on, value: 'PUBLISHED' },
				{ label: statusLabels.off, value: 'DRAFT' },
			],
		},
	]

	const toggle = async (item: T, next: boolean) => {
		if (!onTogglePublish) return

		if (pendingIds.current.has(item.id)) return

		pendingIds.current.add(item.id)
		setSwitching(prev => ({ ...prev, [item.id]: next }))

		try {
			await onTogglePublish(item)
		} finally {
			pendingIds.current.delete(item.id)
			setSwitching(prev => {
				const { [item.id]: _settled, ...rest } = prev

				return rest
			})
		}
	}

	const renderActions = (item: T) => (
		<>
			{actionsExtra?.(item)}
			{onTogglePublish && (
				<Switch
					checked={switching[item.id] ?? item.status === 'PUBLISHED'}
					label={`${item.status === 'PUBLISHED' ? statusLabels.turnOff : statusLabels.turnOn} ${itemLabel(item)}`}
					disabled={item.id in switching}
					onChange={next => toggle(item, next)}
				/>
			)}
			{(onEdit || onDelete) && (
				<RowMenu
					label={itemLabel(item)}
					onEdit={onEdit && (() => onEdit(item))}
					onDelete={onDelete && (() => setDeleteItem(item))}
				/>
			)}
		</>
	)

	const cellOf = (col: CollectionColumn<T>, item: T) =>
		col.render ? col.render(item) : String((item as Record<string, unknown>)[col.key] ?? '')

	const renderCard = (item: T) => {
		const roles = columns.some(col => col.phone)
		const primary = roles ? columns.find(col => col.phone === 'primary') : columns[0]
		const status = roles
			? columns.find(col => col.phone === 'status')
			: columns.find(col => col.key === 'status')
		const secondary = roles
			? columns.filter(col => col.phone === 'secondary')
			: columns.slice(1).filter(col => col.key !== 'status')

		return (
			<div className='flex flex-col gap-3'>
				<div className='flex items-start justify-between gap-3'>
					{primary && <div className='min-w-0'>{cellOf(primary, item)}</div>}
					{status && <div className='shrink-0'>{cellOf(status, item)}</div>}
				</div>
				{secondary.map(col => (
					<div key={col.key} className='text-muted-foreground min-w-0 text-sm'>
						{cellOf(col, item)}
					</div>
				))}
				<div className='border-border -mx-1 flex items-center justify-end gap-1 border-t pt-3'>
					{renderActions(item)}
				</div>
			</div>
		)
	}

	const tanstackColumns = useMemo<DataTableColumnDef<T>[]>(() => {
		const cols: DataTableColumnDef<T>[] = columns.map(col => ({
			id: col.key,
			header: col.header,
			accessorFn: item => (item as Record<string, unknown>)[col.key],
			enableSorting: col.sortable ?? false,
			cell: info =>
				col.render
					? col.render(info.row.original)
					: String((info.row.original as Record<string, unknown>)[col.key] ?? ''),
		}))

		if (!cols.some(c => c.id === 'status')) {
			cols.unshift({
				id: 'status',
				accessorFn: item => item.status || 'PUBLISHED',
				enableSorting: false,
				header: () => null,
				cell: () => null,
				enableHiding: true,
			})
		}

		cols.push({
			id: 'actions',
			enableSorting: false,
			header: () => <div className='text-right'>Actions</div>,
			cell: info => (
				<div className='flex items-center justify-end gap-1 whitespace-nowrap'>
					{renderActions(info.row.original)}
				</div>
			),
		})

		return cols
	}, [columns, actionsExtra, onTogglePublish, onEdit, onDelete, statusLabels, switching])

	const handleDeleteConfirm = async () => {
		if (!deleteItem || !onDelete) return
		setDeleting(true)
		try {
			await onDelete(deleteItem)
			notify('success', `Deleted "${itemLabel(deleteItem)}".`)
			setDeleteItem(null)
		} catch (error) {
			notify('error', errorMessage(error, 'The delete failed. Nothing was removed.'))
		} finally {
			setDeleting(false)
		}
	}

	return (
		<div className='space-y-6'>
			<div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
				<div>
					<h1 className='font-display text-foreground text-2xl font-bold tracking-tight'>
						{title}
					</h1>
					{description && <p className='text-muted-foreground mt-1 text-sm'>{description}</p>}
				</div>
				{onCreate && (
					<Button type='button' variant='signal' onClick={onCreate} className='shrink-0'>
						<Plus className='size-4' />
						<span>{createLabel}</span>
					</Button>
				)}
			</div>

			{error && !loading && (
				<div className='border-destructive/30 bg-destructive/10 text-destructive flex items-center justify-between rounded-xl border p-4 font-mono text-xs'>
					<div>
						<span className='font-semibold'>API Error: </span>
						<span>{error}</span>
					</div>
					{onRetry && (
						<Button
							type='button'
							variant='outline'
							size='sm'
							onClick={onRetry}
							className='h-7 text-xs'>
							Retry
						</Button>
					)}
				</div>
			)}

			<DataTable
				columns={tanstackColumns}
				data={items}
				loading={loading}
				totalCount={totalCount}
				renderCard={renderCard}
				onRowClick={
					viewHref ? item => guardedNavigate(() => router.push(viewHref(item))) : undefined
				}
				defaultSort={defaultSort}
				pageSize={10}
				filters={statusFilterOptions}
				disableDateRange
				emptyState={{
					title: `No ${title.toLowerCase()} yet`,
					description: onCreate ? 'Create the first one to see it here.' : undefined,
					action: onCreate ? (
						<Button type='button' variant='signal' onClick={onCreate}>
							<Plus className='size-4' />
							<span>{createLabel}</span>
						</Button>
					) : undefined,
				}}
			/>

			<ConfirmDialog
				open={Boolean(deleteItem)}
				onOpenChange={open => !open && setDeleteItem(null)}
				title={`Delete "${deleteItem ? itemLabel(deleteItem) : ''}"?`}
				description='It disappears from the site and admin, and the delete is recorded in the audit log.'
				confirmLabel='Delete'
				loading={deleting}
				onConfirm={handleDeleteConfirm}
			/>
		</div>
	)
}
