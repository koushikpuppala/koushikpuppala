import type { SelectOption } from 'types/components'

export const ROBOTS_OPTIONS: SelectOption<string>[] = [
	{ label: 'index, follow (Standard Public)', value: 'index,follow' },
	{ label: 'noindex, follow (Staging / Pre-launch)', value: 'noindex,follow' },
	{ label: 'noindex, nofollow (Private)', value: 'noindex,nofollow' },
]
