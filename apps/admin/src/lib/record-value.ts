import type { SearchRecord } from 'types/components/admin'

export const valueAt = (record: SearchRecord, path: string): unknown =>
	path
		.split('.')
		.reduce<unknown>(
			(current, key) =>
				current && typeof current === 'object' ? (current as SearchRecord)[key] : undefined,
			record,
		)

export const isEmptyValue = (value: unknown): boolean =>
	value === undefined ||
	value === null ||
	value === '' ||
	(Array.isArray(value) && value.length === 0)
