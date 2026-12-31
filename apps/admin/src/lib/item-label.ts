export const itemLabel = (item: object): string => {
	const record = item as Record<string, unknown>
	const name = ['title', 'name', 'label', 'degree', 'platform', 'key', 'value'].find(
		key => typeof record[key] === 'string' && record[key],
	)

	return name ? String(record[name]) : 'this record'
}
