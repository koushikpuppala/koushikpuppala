'use client'

import type { ListResult } from 'types/api'
import type { ItemOf, ListFetcher, ListQueryOptions } from 'types/components/admin'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toItems } from 'actions/collection'
import { toListQuery } from 'lib/list-query'

// Raised by changes made outside a list page (the command palette), so a visible list reloads.
export const DATA_CHANGED_EVENT = 'admin:data-changed'

export const useLatestRequest = (): (() => AbortSignal) => {
	const controller = useRef<AbortController | null>(null)

	useEffect(() => () => controller.current?.abort(), [])

	return useCallback(() => {
		controller.current?.abort()
		controller.current = new AbortController()

		return controller.current.signal
	}, [])
}

export const useServerList = <R extends ListResult<unknown>>(
	fetchPage: ListFetcher<R>,
	options?: ListQueryOptions,
) => {
	const searchParams = useSearchParams()
	const nextSignal = useLatestRequest()

	const query = toListQuery(searchParams, options).toString()

	const [data, setData] = useState<R | null>(null)
	const [loading, setLoading] = useState(true)
	const [error, setError] = useState<string | null>(null)

	const reload = useCallback(async () => {
		const signal = nextSignal()

		setLoading(true)
		setError(null)

		const res = await fetchPage(new URLSearchParams(query), signal)

		if (res.aborted || signal.aborted) return

		if (res.data) setData(res.data)
		else setError(res.error ?? 'Failed to load the list from the API.')

		setLoading(false)
	}, [fetchPage, nextSignal, query])

	useEffect(() => {
		reload()
	}, [reload])

	useEffect(() => {
		window.addEventListener(DATA_CHANGED_EVENT, reload)

		return () => window.removeEventListener(DATA_CHANGED_EVENT, reload)
	}, [reload])

	const items = useMemo(() => (data ? toItems(data as ListResult<ItemOf<R>>) : []), [data])

	const total = (data && !Array.isArray(data) ? data.pagination?.total : undefined) ?? items.length

	return { data, items, total, loading, error, setError, reload }
}
