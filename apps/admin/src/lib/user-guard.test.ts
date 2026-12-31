import { describe, expect, it } from 'vitest'
import { LAST_ADMIN_REASON, SELF_REASON } from 'constants/user-guards'
import { userGuard } from 'lib/user-guard'

describe('userGuard', () => {
	const admin = { id: 'u1', role: 'ADMIN' as const, status: 'ACTIVE' as const }
	const editor = { id: 'u2', role: 'EDITOR' as const, status: 'ACTIVE' as const }

	it('blocks the caller from changing their own account, whatever the admin count', () => {
		expect(userGuard(admin, 'u1', 3)).toEqual({ self: true, lastAdmin: false, reason: SELF_REASON })
	})

	it('blocks the last active administrator, counted over the whole table', () => {
		expect(userGuard(admin, 'u9', 1)).toEqual({
			self: false,
			lastAdmin: true,
			reason: LAST_ADMIN_REASON,
		})
	})

	it('lets an inactive administrator go while one other is active', () => {
		const inactive = { id: 'u3', role: 'ADMIN' as const, status: 'INACTIVE' as const }

		expect(userGuard(inactive, 'u9', 1).reason).toBeNull()
	})

	it('allows other people while another administrator exists', () => {
		expect(userGuard(admin, 'u9', 2).reason).toBeNull()
		expect(userGuard(editor, 'u1', 1).reason).toBeNull()
	})
})
