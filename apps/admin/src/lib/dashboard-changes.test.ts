import type { RecentAudit } from 'types/components/admin'
import { describe, expect, it } from 'vitest'
import { groupChanges } from 'lib/dashboard-changes'

const audit = (id: string, action: string, actor = 'Ada', entity = 'Project'): RecentAudit =>
	({ id, action, actor, entity, createdAt: '2026-12-31T10:00:00Z' }) as RecentAudit

describe('groupChanges', () => {
	it('turns a run of sign ins by one person into one row', () => {
		const rows = groupChanges([audit('1', 'LOGIN'), audit('2', 'LOGIN'), audit('3', 'LOGIN')], 8)

		expect(rows).toHaveLength(1)
		expect(rows[0]?.title).toBe('Ada signed in 3 times')
	})

	it('writes content edits as sentences and keeps their order', () => {
		const rows = groupChanges(
			[
				audit('1', 'LOGIN'),
				audit('2', 'UPDATE', 'Ada', 'Project'),
				audit('3', 'DELETE', 'Bo', 'Skill'),
			],
			8,
		)

		expect(rows.map(row => row.title)).toEqual([
			'Ada signed in',
			'Updated project',
			'Deleted skill',
		])
		expect(rows[2]?.detail).toBe('by Bo')
	})

	it('splits sign in runs by person and caps the rows', () => {
		const rows = groupChanges(
			[audit('1', 'LOGIN', 'Ada'), audit('2', 'LOGIN', 'Bo'), audit('3', 'LOGOUT', 'Bo')],
			2,
		)

		expect(rows.map(row => row.title)).toEqual(['Ada signed in', 'Bo signed in or out 2 times'])
	})
})
