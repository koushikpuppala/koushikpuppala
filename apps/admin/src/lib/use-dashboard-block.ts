'use client'

import type { FetchResult } from 'types/api'
import type { DashboardBlock, DashboardBlockState, DashboardBlocks } from 'types/components/admin'
import { useCallback, useEffect, useState } from 'react'
import { useLatestRequest } from 'lib/use-server-list'
import {
	loadActivity,
	loadAudits,
	loadFinish,
	loadFreshness,
	loadInbox,
	loadContacts,
	loadDrafts,
	loadHealth,
	loadMedia,
	loadProjects,
	loadTraffic,
} from 'lib/dashboard-loaders'

export const useDashboardBlock = <T>(
	load: (signal: AbortSignal) => Promise<FetchResult<T>>,
): DashboardBlock<T> => {
	const nextSignal = useLatestRequest()
	const [state, setState] = useState<DashboardBlockState<T>>({
		status: 'loading',
		data: null,
		error: null,
		refreshing: true,
	})

	const reload = useCallback(async () => {
		const signal = nextSignal()

		setState(prev => ({ ...prev, refreshing: true }))

		const res = await load(signal)

		if (res.aborted || signal.aborted) return

		// A failed reload keeps the last data so the attention strip can keep its stale items.
		setState(prev =>
			res.data !== null
				? { status: 'ready', data: res.data, error: null, refreshing: false }
				: { status: 'error', data: prev.data, error: res.error, refreshing: false },
		)
	}, [load, nextSignal])

	useEffect(() => {
		reload()
	}, [reload])

	return { ...state, reload }
}

export const useDashboardBlocks = (): DashboardBlocks => ({
	projects: useDashboardBlock(loadProjects),
	contacts: useDashboardBlock(loadContacts),
	media: useDashboardBlock(loadMedia),
	drafts: useDashboardBlock(loadDrafts),
	audits: useDashboardBlock(loadAudits),
	health: useDashboardBlock(loadHealth),
	activity: useDashboardBlock(loadActivity),
	inbox: useDashboardBlock(loadInbox),
	traffic: useDashboardBlock(loadTraffic),
	finish: useDashboardBlock(loadFinish),
	freshness: useDashboardBlock(loadFreshness),
})
