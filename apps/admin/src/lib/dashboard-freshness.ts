import { daysBetween } from 'lib/activity-days'

export const STALE_AFTER_DAYS = 180

// A missing date means the content was never written, which reads as stale too.
export const isStale = (updatedAt: string | null, now: Date): boolean =>
	updatedAt === null || daysBetween(new Date(updatedAt), now) >= STALE_AFTER_DAYS
