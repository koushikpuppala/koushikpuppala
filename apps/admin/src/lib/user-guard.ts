import type { UserRecord } from 'types/api'
import type { UserGuard } from 'types/components/admin'
import { LAST_ADMIN_REASON, SELF_REASON } from 'constants/user-guards'

// The API enforces these rules; this only explains them before a request is sent. `adminCount`
// counts every administrator in the table, not just the visible rows.
export const userGuard = (
	target: Pick<UserRecord, 'id' | 'role'> | null,
	callerId: string | undefined,
	adminCount: number,
): UserGuard => {
	const self = Boolean(target && callerId && target.id === callerId)
	const lastAdmin = target?.role === 'ADMIN' && adminCount <= 1

	return { self, lastAdmin, reason: self ? SELF_REASON : lastAdmin ? LAST_ADMIN_REASON : null }
}
