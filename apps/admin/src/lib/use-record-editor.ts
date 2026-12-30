'use client'

import type {
	EditorFieldErrors,
	RecordEditorOptions,
	RecordEditorState,
	RecordRouteParams,
} from 'types/components/admin'
import { useEffect, useMemo, useState, type SubmitEvent } from 'react'
import { useParams } from 'next/navigation'
import { useLeaveGuard } from 'lib/use-leave-guard'
import { useToast } from 'lib/toast'

// Only the fields that differ go to the API, so a switch flipped after the form loaded is not overwritten.
const changedFields = <P extends object>(next: P, base: P): Partial<P> =>
	Object.fromEntries(
		Object.entries(next).filter(
			([key, value]) => JSON.stringify(value) !== JSON.stringify(base[key as keyof P]),
		),
	) as Partial<P>

export const useRecordEditor = <Form extends object, Payload extends object, Rec extends object>({
	mode,
	subject,
	listHref,
	fieldPrefix,
	empty,
	toForm,
	toPayload,
	validate,
	nameOf,
	errorField,
	get,
	save,
}: RecordEditorOptions<Form, Payload, Rec>): RecordEditorState<Form> => {
	const params = useParams<RecordRouteParams>()
	const id = mode === 'edit' ? params.id : undefined
	const { notify } = useToast()

	const [form, setForm] = useState<Form>(empty)
	const [baseline, setBaseline] = useState<Form>(empty)
	const [loading, setLoading] = useState(mode === 'edit')
	const [loadError, setLoadError] = useState<string | null>(null)
	const [missing, setMissing] = useState(false)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState<string | null>(null)
	const [fieldErrors, setFieldErrors] = useState<EditorFieldErrors>({})

	const dirty = useMemo(
		() => JSON.stringify(toPayload(form)) !== JSON.stringify(toPayload(baseline)),
		[form, baseline],
	)
	const guard = useLeaveGuard(dirty)

	const reload = async () => {
		if (!id) return

		setLoading(true)
		setLoadError(null)

		const res = await get(id)

		if (res.data) {
			const loaded = toForm(res.data)

			setForm(loaded)
			setBaseline(loaded)
		} else if (res.statusCode === 404 || res.statusCode === 400) {
			setMissing(true)
		} else {
			setLoadError(res.error ?? `The ${subject} could not be loaded.`)
		}

		setLoading(false)
	}

	useEffect(() => {
		void reload()
	}, [id])

	const setField = <K extends keyof Form>(key: K, value: Form[K]) => {
		setForm(prev => ({ ...prev, [key]: value }))
		setFieldErrors(prev => ({ ...prev, [key as string]: undefined }))
	}

	const focusField = (key: string) => document.getElementById(`${fieldPrefix}-${key}`)?.focus()

	const submit = async (event: SubmitEvent<HTMLFormElement>) => {
		event.preventDefault()

		const errors = validate(form)
		const [firstInvalid] = Object.keys(errors)

		setFieldErrors(errors)

		if (firstInvalid) return focusField(firstInvalid)

		const payload = toPayload(form)
		const body = id ? changedFields(payload, toPayload(baseline)) : payload

		if (id && Object.keys(body).length === 0) return guard.goBack(listHref)

		setSaving(true)
		setSaveError(null)

		const res = await save(id, body)

		setSaving(false)

		if (res.error) {
			setSaveError(res.error)

			const field = errorField?.(res.error)

			if (field) {
				setFieldErrors({ [field]: res.error })
				focusField(field)
			}

			return
		}

		notify('success', id ? `Saved "${nameOf(payload)}".` : `Created "${nameOf(payload)}".`)
		guard.finish(listHref)
	}

	return {
		id,
		form,
		setForm,
		setField,
		loading,
		loadError,
		missing,
		reload,
		saving,
		saveError,
		fieldErrors,
		dirty,
		guard,
		submit,
	}
}
