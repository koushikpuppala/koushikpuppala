'use client'

import type { DeepLinkOptions } from 'types/components/admin'
import { useEffect, useRef } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

// Lets the command palette open a list page's dialog: `?new=1` starts a new record and `?edit=<id>`
// opens one. The address is cleaned right away so a refresh does not reopen the dialog.
export const useDeepLink = ({ enabled = true, onNew, onEdit }: DeepLinkOptions) => {
	const params = useSearchParams()
	const router = useRouter()
	const pathname = usePathname()
	const handled = useRef('')

	useEffect(() => {
		const isNew = params.get('new') === '1'
		const editId = params.get('edit')
		const key = `${isNew}|${editId}`

		if (!enabled || (!isNew && !editId) || handled.current === key) return

		handled.current = key

		const rest = new URLSearchParams(params)
		rest.delete('new')
		rest.delete('edit')
		router.replace(rest.size ? `${pathname}?${rest}` : pathname)

		if (isNew) onNew()
		else if (editId) void onEdit(editId)
	}, [enabled, params, router, pathname, onNew, onEdit])
}
