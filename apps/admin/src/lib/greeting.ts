import type { GreetingParts } from 'types/components/admin'

export const greetingFor = (hour: number): string => {
	if (hour < 5) return 'Good night'
	if (hour < 12) return 'Good morning'
	if (hour < 18) return 'Good afternoon'

	return 'Good evening'
}

export const firstName = (displayName: string | undefined, email: string | undefined): string => {
	const source = displayName?.trim() || email?.split('@')[0] || ''

	return source.split(/\s+/)[0] || 'there'
}

export const greetingParts = (
	now: Date,
	displayName: string | undefined,
	email: string | undefined,
): GreetingParts => ({ greeting: greetingFor(now.getHours()), name: firstName(displayName, email) })
