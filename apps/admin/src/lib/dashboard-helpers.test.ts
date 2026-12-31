import type { AttentionState } from 'types/components/admin'
import { describe, expect, it } from 'vitest'
import { dayRanges, daysBetween, emptyDays, peak, totalOf } from 'lib/activity-days'
import { isStale } from 'lib/dashboard-freshness'
import { summaryLine } from 'lib/dashboard-summary'
import { firstName, greetingFor, greetingParts } from 'lib/greeting'

const state = (over: Partial<AttentionState>): AttentionState => ({
	items: [],
	loading: 0,
	unavailable: [],
	clear: false,
	...over,
})

describe('greeting', () => {
	it('changes at the hour boundaries', () => {
		expect([0, 4, 5, 11, 12, 17, 18, 23].map(greetingFor)).toEqual([
			'Good night',
			'Good night',
			'Good morning',
			'Good morning',
			'Good afternoon',
			'Good afternoon',
			'Good evening',
			'Good evening',
		])
	})

	it('uses the first word of the name, then the email, then a fallback', () => {
		expect(firstName('Koushik Puppala', 'k@x.test')).toBe('Koushik')
		expect(firstName('  ', 'ada@example.test')).toBe('ada')
		expect(firstName(undefined, undefined)).toBe('there')
		expect(greetingParts(new Date(2026, 0, 1, 9), 'Ada Lovelace', undefined)).toEqual({
			greeting: 'Good morning',
			name: 'Ada',
		})
	})
})

describe('activity days', () => {
	const now = new Date(2026, 2, 5, 15, 30)

	it('lists 14 local days ending today, oldest first', () => {
		const days = dayRanges(now)

		expect(days).toHaveLength(14)
		expect(days[13]?.date).toBe('2026-03-05')
		expect(days[0]?.date).toBe('2026-02-20')
		expect(new Date(days[13]?.from ?? '').getHours()).toBe(0)
	})

	it('sums and finds the peak, with empty days at zero', () => {
		const days = emptyDays(now)

		expect(peak(days)).toBe(0)

		const filled = days.map((day, index) => ({
			...day,
			changes: index,
			messages: index === 3 ? 9 : 0,
		}))

		expect(peak(filled)).toBe(13)
		expect(totalOf(filled, 'messages')).toBe(9)
		expect(totalOf(filled, 'changes')).toBe(91)
	})

	it('counts whole days between two dates and never goes below zero', () => {
		expect(daysBetween(new Date('2026-01-01'), new Date('2026-01-31'))).toBe(30)
		expect(daysBetween(new Date('2026-02-01'), new Date('2026-01-01'))).toBe(0)
	})
})

describe('summary line', () => {
	it('names what needs you, or says all is well', () => {
		const one = {
			id: 'unread',
			label: 'unread message',
			count: 1,
			href: '/',
			tone: 'signal' as const,
		}
		const two = {
			id: 'drafts',
			label: 'unpublished drafts',
			count: 2,
			href: '/',
			tone: 'signal' as const,
		}
		const down = { id: 'db', label: 'PostgreSQL is down', href: '/', tone: 'destructive' as const }

		expect(summaryLine(state({ items: [one] }))).toBe('You have 1 unread message.')
		expect(summaryLine(state({ items: [one, two] }))).toBe(
			'You have 1 unread message and 2 unpublished drafts.',
		)
		expect(summaryLine(state({ items: [down, one] }))).toBe('PostgreSQL is down')
		expect(summaryLine(state({ clear: true }))).toBe('Everything is up to date.')
		expect(summaryLine(state({ loading: 1 }))).toBe('Checking the studio…')
		expect(summaryLine(state({ unavailable: ['contacts'] }))).toBe('Some checks could not load.')
	})
})

describe('freshness', () => {
	const now = new Date('2026-12-31T00:00:00Z')

	it('flags content untouched for six months, and content never written', () => {
		expect(isStale('2026-12-01T00:00:00Z', now)).toBe(false)
		expect(isStale('2026-07-05T00:00:00Z', now)).toBe(false)
		expect(isStale('2026-07-01T00:00:00Z', now)).toBe(true)
		expect(isStale(null, now)).toBe(true)
	})
})
