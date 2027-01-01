import type { AclRule } from 'types/models'

import { DTO_FIELDS } from 'types/api'
import { adminFetch } from 'lib/api-client'
import { createCollectionActions } from 'actions/collection'

const BASE = '/api/v1/acl-rules'

const { list, get, save, remove } = createCollectionActions<AclRule>(BASE, DTO_FIELDS.aclRule)

export const accessRulesActions = {
	list,
	get,
	save,
	remove,

	setEnabled: (id: string, enabled: boolean) =>
		adminFetch<AclRule>(`${BASE}/${id}`, { method: 'PATCH', body: JSON.stringify({ enabled }) }),
}
