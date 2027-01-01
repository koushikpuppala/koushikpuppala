import type { ActivityDay } from 'types/components/admin'

const DAY_MS = 24 * 60 * 60 * 1000

export const ACTIVITY_DAYS = 14

const pad = (value: number) => String(value).padStart(2, '0')

// Days are local: the editor reads "today" in their own time, so the API range is the local day's bounds.
export const dayRanges = (now: Date, count: number = ACTIVITY_DAYS) =>
	Array.from({ length: count }, (_, index) => {
		const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - index))
		const end = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999)

		return {
			date: `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`,
			label: start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
			from: start.toISOString(),
			to: end.toISOString(),
		}
	})

export const emptyDays = (now: Date): ActivityDay[] =>
	dayRanges(now).map(({ date, label }) => ({ date, label, changes: 0, messages: 0 }))

export const peak = (days: ActivityDay[]): number =>
	days.reduce((max, day) => Math.max(max, day.changes ?? 0, day.messages), 0)

export const totalOf = (days: ActivityDay[], key: 'changes' | 'messages'): number =>
	days.reduce((sum, day) => sum + (day[key] ?? 0), 0)

export const hasChanges = (days: ActivityDay[]): boolean => days.some(day => day.changes !== null)

export const daysBetween = (from: Date, to: Date): number =>
	Math.max(0, Math.floor((to.getTime() - from.getTime()) / DAY_MS))
