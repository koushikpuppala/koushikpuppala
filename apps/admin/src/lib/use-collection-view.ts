'use client'

import type { ListResult } from 'types/api'
import type {
	CollectionItem,
	CollectionViewOptions,
	CollectionViewState,
} from 'types/components/admin'
import { useMemo, useState } from 'react'
import { useServerList } from 'lib/use-server-list'
import { useToast } from 'lib/toast'
import { itemLabel } from 'lib/item-label'
import { useDeepLink } from 'lib/use-deep-link'

export const useCollectionView = <R extends ListResult<unknown>, Row extends CollectionItem, P>({
	list,
	listOptions,
	toRow,
	save,
	remove,
	togglePublish,
	fetchOne,
}: CollectionViewOptions<R, Row, P>): CollectionViewState<Row, P> => {
	const { items, total, loading, error, reload } = useServerList(list, listOptions)
	const { notify } = useToast()
	const [open, setOpen] = useState(false)
	const [record, setRecord] = useState<Row | null>(null)

	const rows = useMemo(() => items.map(toRow), [items])

	const openDialog = (row: Row | null) => {
		setRecord(row)
		setOpen(true)
	}

	// Only views whose form is a dialog opt in with `fetchOne`; the others edit on their own page.
	useDeepLink({
		enabled: Boolean(fetchOne),
		onNew: () => openDialog(null),
		onEdit: async id => {
			const res = await fetchOne?.(id)

			if (res?.data) openDialog(toRow(res.data))
			else notify('error', res?.error ?? 'That record could not be loaded.')
		},
	})

	const onSave = async (data: P) => {
		const res = await save(record?.id, data)

		if (res.error) {
			if (res.statusCode === 409) notify('error', res.error)
			throw new Error(res.error)
		}

		notify('success', `${record ? 'Saved' : 'Created'} "${itemLabel(data as object)}".`)
		await reload()
	}

	const onDelete = async (row: Row) => {
		const res = await remove(row.id)

		if (res.error) throw new Error(res.error)

		await reload()
	}

	const onTogglePublish = async (row: Row) => {
		const res = await togglePublish(row)

		if (res.error) {
			notify('error', res.error)
			return
		}

		await reload()
	}

	return {
		manager: {
			items: rows,
			totalCount: total,
			loading,
			error,
			onRetry: reload,
			onCreate: () => openDialog(null),
			onEdit: openDialog,
			onDelete,
			onTogglePublish,
		},
		dialog: { open, onOpenChange: setOpen, record, onSave },
	}
}
