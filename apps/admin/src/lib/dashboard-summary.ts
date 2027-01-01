import type { AttentionState } from 'types/components/admin'

// One calm sentence for the hero, built from the same items the attention chips show.
export const summaryLine = (state: AttentionState): string => {
	const counted = state.items.filter(item => item.count !== undefined)
	const alerts = state.items.filter(item => item.count === undefined)

	if (alerts.length > 0) return alerts.map(item => item.label).join('. ')

	if (counted.length > 0) {
		const parts = counted.map(item => `${item.count} ${item.label}`)

		return parts.length === 1 ? `You have ${parts[0]}.` : `You have ${parts.join(' and ')}.`
	}

	if (state.loading > 0) return 'Checking the studio…'

	return state.clear ? 'Everything is up to date.' : 'Some checks could not load.'
}
