import type { CompletenessSection } from 'types/components/admin'

export const completionShare = (sections: CompletenessSection[]): number =>
	sections.length === 0
		? 0
		: Math.round((sections.filter(section => section.done).length / sections.length) * 100)
