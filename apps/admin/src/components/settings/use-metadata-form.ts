'use client'

import type { MediaFile, MetadataRecord } from 'types/models'
import type { MetadataForm, MetadataFormState, PathPreset } from 'types/components/admin'
import { useCallback, useEffect, useMemo, useRef, useState, type SubmitEvent } from 'react'
import { PAGE_ROUTES } from 'constants/seo'
import { toItems } from 'actions/collection'
import { SITE_URL } from 'constants/site-url'
import { mediaActions } from 'actions/media'
import { metadataActions } from 'actions/metadata'
import { useLatestRequest } from 'lib/use-server-list'
import { useLeaveGuard } from 'lib/use-leave-guard'
import { useToast } from 'lib/toast'

const PAGE_QUERY = new URLSearchParams({ type: 'PAGE', limit: '100' })

const blankFor = (key: string): MetadataForm => ({
	id: null,
	key,
	title: '',
	description: '',
	canonicalUrl: `${SITE_URL}${key === '/' ? '' : key}`,
	ogImage: '',
	robots: 'index,follow',
	keywords: [],
	isPublished: true,
})

const fromRecord = (record: MetadataRecord): MetadataForm => ({
	id: record.id ?? null,
	key: record.key,
	title: record.title || '',
	description: record.description || '',
	canonicalUrl: record.canonicalUrl || '',
	ogImage: record.ogImage || '',
	robots: record.robots || 'index,follow',
	keywords: record.keywords || [],
	isPublished: record.isPublished,
})

export const useMetadataForm = (onSaved: () => void): MetadataFormState => {
	const nextSignal = useLatestRequest()
	const nextLookupSignal = useLatestRequest()
	const { notify } = useToast()
	const [form, setForm] = useState<MetadataForm>(blankFor('/'))
	const [baseline, setBaseline] = useState<MetadataForm>(blankFor('/'))
	const [records, setRecords] = useState<MetadataRecord[]>([])
	const [loading, setLoading] = useState(true)
	const [loadedOnce, setLoadedOnce] = useState(false)
	const [fetchError, setFetchError] = useState<string | null>(null)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState('')
	const [pendingPath, setPendingPath] = useState<string | null>(null)
	const [libraryUrl, setLibraryUrl] = useState<string | null>(null)
	const started = useRef(false)

	const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(baseline), [form, baseline])
	const guard = useLeaveGuard(dirty)

	const setField = <K extends keyof MetadataForm>(key: K, value: MetadataForm[K]) =>
		setForm(prev => ({ ...prev, [key]: value }))

	const show = useCallback((next: MetadataForm) => {
		setForm(next)
		setBaseline(next)
		setSaveError('')
		setLibraryUrl(null)
	}, [])

	const open = (key: string, source: MetadataRecord[]) => {
		const existing = source.find(record => record.key === key)

		show(existing ? fromRecord(existing) : blankFor(key))
	}

	const load = useCallback(
		async (initialKey?: string) => {
			const signal = nextSignal()

			setLoading(true)
			setFetchError(null)

			const res = await metadataActions.list<MetadataRecord>(PAGE_QUERY, signal)

			if (res.aborted) return

			if (res.data) {
				const list = toItems(res.data)

				setRecords(list)

				if (initialKey) open(initialKey, list)
			} else setFetchError(res.error ?? 'Failed to load settings from server.')

			setLoading(false)
			setLoadedOnce(true)
		},
		[nextSignal, show],
	)

	useEffect(() => {
		if (started.current) return

		started.current = true
		void load('/')
	}, [load])

	const routes = useMemo<PathPreset[]>(() => {
		const extra = records
			.filter(record => !PAGE_ROUTES.some(route => route.key === record.key))
			.map(record => ({ key: record.key, label: record.key }))

		return [...PAGE_ROUTES, ...extra]
	}, [records])

	const savedKeys = useMemo(() => records.map(record => record.key), [records])

	const requestPath = (key: string) => {
		if (key === form.key) return

		if (dirty) setPendingPath(key)
		else open(key, records)
	}

	const confirmPath = () => {
		if (pendingPath) open(pendingPath, records)

		setPendingPath(null)
	}

	const cancelPath = () => setPendingPath(null)

	const discard = () => {
		setForm(baseline)
		setSaveError('')
		setLibraryUrl(null)
	}

	const reload = () => {
		void load(dirty ? undefined : form.key)
		onSaved()
	}

	useEffect(() => {
		if (!form.ogImage || libraryUrl === form.ogImage) return

		const signal = nextLookupSignal()
		const fileName = form.ogImage.split('/').pop() ?? ''
		const query = new URLSearchParams({ search: decodeURIComponent(fileName), limit: '50' })

		void mediaActions.list<MediaFile>(query, signal).then(res => {
			if (res.aborted || !res.data) return

			if (toItems(res.data).some(item => item.url === form.ogImage)) setLibraryUrl(form.ogImage)
		})
	}, [form.ogImage])

	const save = async (event?: SubmitEvent<HTMLFormElement>) => {
		event?.preventDefault()
		setSaving(true)
		setSaveError('')

		const { id, ...rest } = form
		const fields = {
			...rest,
			canonicalUrl: rest.canonicalUrl || null,
			ogImage: rest.ogImage || null,
		}

		try {
			const res = id
				? await metadataActions.update<MetadataRecord>(id, fields)
				: await metadataActions.create<MetadataRecord>({
						...fields,
						type: 'PAGE',
						value: { title: form.title, description: form.description },
					})

			if (res.data) {
				const saved = { ...form, id: res.data.id ?? id }

				setForm(saved)
				setBaseline(saved)
				notify('success', `Saved settings for ${form.key}.`)
				void load()
				onSaved()
			} else if (res.error) setSaveError(res.error)
		} catch (error) {
			setSaveError(error instanceof Error ? error.message : 'Failed to save settings.')
		} finally {
			setSaving(false)
		}
	}

	const current = records.find(record => record.key === form.key)
	const root = records.find(record => record.key === '/')

	return {
		form,
		setField,
		routes,
		savedKeys,
		requestPath,
		pendingPath,
		confirmPath,
		cancelPath,
		dirty,
		updatedAt: current?.updatedAt ?? null,
		fallback: { title: root?.title ?? '', description: root?.description ?? '' },
		ogFromLibrary: !form.ogImage || libraryUrl === form.ogImage,
		pickImage: url => {
			setField('ogImage', url)
			setLibraryUrl(url)
		},
		loading,
		loadedOnce,
		fetchError,
		saving,
		saveError,
		save,
		discard,
		reload,
		guard,
	}
}
