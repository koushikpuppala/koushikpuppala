import type { UserRecord } from 'types/api'
import type { UserGuard } from 'types/components/admin'
import { LAST_ADMIN_REASON, SELF_REASON } from 'constants/user-guards'

// The API enforces these rules; this only explains them before a request is sent.
// `activeAdminCount` counts every active administrator in the table, not just the visible rows.
export const userGuard = (
	target: Pick<UserRecord, 'id' | 'role' | 'status'> | null,
	callerId: string | undefined,
	activeAdminCount: number,
): UserGuard => {
	const self = Boolean(target && callerId && target.id === callerId)
	const lastAdmin = target?.role === 'ADMIN' && target.status === 'ACTIVE' && activeAdminCount <= 1

	return { self, lastAdmin, reason: self ? SELF_REASON : lastAdmin ? LAST_ADMIN_REASON : null }
}
