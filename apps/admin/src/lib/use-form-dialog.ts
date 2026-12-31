'use client'

import type { EditorFieldErrors, FormDialogOptions, FormDialogState } from 'types/components/admin'
import { useEffect, useMemo, useState, type SubmitEvent } from 'react'
import { errorMessage } from 'components/ui/form-error'
import { changedFields } from 'lib/changed-fields'

export const useFormDialog = <T, P extends object = Partial<T>>({
	open,
	record,
	empty,
	normalize = value => value,
	toPayload,
	onSave,
	onOpenChange,
	fieldPrefix,
	validate,
}: FormDialogOptions<T, P>): FormDialogState<T> => {
	const [form, setForm] = useState<Partial<T>>(record ? normalize(record) : empty)
	const [saving, setSaving] = useState(false)
	const [saveError, setSaveError] = useState<string | null>(null)
	const [fieldErrors, setFieldErrors] = useState<EditorFieldErrors>({})

	const initial = () => (record ? normalize(record) : empty)

	useEffect(() => {
		if (!open) return

		setForm(initial())
		setSaveError(null)
		setFieldErrors({})
	}, [open, record])

	const dirty = useMemo(
		() => JSON.stringify(toPayload(form)) !== JSON.stringify(toPayload(initial())),
		[form, record],
	)

	const setField = <K extends keyof T>(key: K, value: T[K]) => {
		setForm(prev => ({ ...prev, [key]: value }))
		setFieldErrors(prev => ({ ...prev, [key as string]: undefined }))
	}

	const submit = async (event?: SubmitEvent<HTMLFormElement>) => {
		event?.preventDefault()

		const errors = validate?.(form) ?? {}
		const [firstInvalid] = Object.keys(errors)

		setFieldErrors(errors)

		if (firstInvalid) {
			document.getElementById(`${fieldPrefix}-${firstInvalid}`)?.focus()
			return
		}

		setSaving(true)
		setSaveError(null)

		try {
			const payload = toPayload(form)
			const editing = Boolean(record && 'id' in record && record.id)
			const body = editing ? changedFields(payload, toPayload(initial())) : payload

			if (editing && Object.keys(body).length === 0) {
				onOpenChange(false)
				return
			}

			await onSave(body as P)
			setForm(initial())
			onOpenChange(false)
		} catch (error) {
			setSaveError(errorMessage(error))
		} finally {
			setSaving(false)
		}
	}

	return { form, setForm, setField, saving, saveError, fieldErrors, dirty, submit }
}
