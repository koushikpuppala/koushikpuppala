'use client'

import { viewPath } from 'lib/view-path'
import type {
	AclRuleRow,
	CollectionColumn,
	ListQueryOptions,
	StatusLabels,
} from 'types/components/admin'
import type { AclRuleType } from 'types/enums'
import { Badge } from 'components/ui/badge'
import { toPublishState } from 'lib/publish-state'
import { useCollectionView } from 'lib/use-collection-view'
import { accessRulesActions } from 'actions/access-rules'
import { CollectionManager } from 'components/cms/collection-manager'
import { AccessRuleFormDialog } from 'components/access-rules/access-rule-form-dialog'

const LIST_OPTIONS: ListQueryOptions = {
	sort: { status: 'enabled' },
	filters: { status: value => ['enabled', String(value === 'PUBLISHED')] },
}

const STATUS_LABELS: StatusLabels = {
	on: 'Enabled',
	off: 'Disabled',
	turnOn: 'Enable',
	turnOff: 'Disable',
}

const TYPE_LABELS: Record<AclRuleType, string> = {
	IP: 'IP address',
	CIDR: 'CIDR block',
	USER_AGENT: 'User agent',
}

export const AccessRulesView = () => {
	const { manager, dialog } = useCollectionView({
		list: accessRulesActions.list,
		listOptions: LIST_OPTIONS,
		toRow: (item): AclRuleRow => ({ ...item, status: toPublishState(item.enabled) }),
		save: accessRulesActions.save,
		fetchOne: accessRulesActions.get,
		remove: accessRulesActions.remove,
		togglePublish: row => accessRulesActions.setEnabled(row.id, row.status === 'DRAFT'),
	})

	const columns: CollectionColumn<AclRuleRow>[] = [
		{
			key: 'value',
			phone: 'primary',
			sortable: true,
			header: 'Rule',
			render: rule => (
				<div>
					<p className='text-foreground font-mono font-semibold'>{rule.value}</p>
					<p className='text-muted-foreground text-xs'>{rule.note || TYPE_LABELS[rule.type]}</p>
				</div>
			),
		},
		{
			key: 'action',
			phone: 'secondary',
			sortable: true,
			header: 'Action',
			render: rule => (
				<Badge variant={rule.action === 'BLOCK' ? 'destructive' : 'success'}>{rule.action}</Badge>
			),
		},
		{
			key: 'type',
			phone: 'secondary',
			sortable: true,
			header: 'Match',
			render: rule => <span className='text-xs'>{TYPE_LABELS[rule.type]}</span>,
		},
		{
			key: 'priority',
			phone: 'hidden',
			sortable: true,
			header: 'Priority',
			render: rule => <span className='font-mono text-xs'>{rule.priority}</span>,
		},
		{
			key: 'status',
			phone: 'status',
			sortable: true,
			header: 'Status',
			render: rule => (
				<Badge variant={rule.enabled ? 'success' : 'warning'}>
					{rule.enabled ? STATUS_LABELS.on : STATUS_LABELS.off}
				</Badge>
			),
		},
	]

	return (
		<div>
			<CollectionManager
				{...manager}
				viewHref={item => viewPath('access-rules', item.id)}
				title='Access Rules'
				description='Allow or block requests to the API by IP address, CIDR block or user agent. A request that matches no rule is allowed.'
				columns={columns}
				createLabel='Add Rule'
				statusLabels={STATUS_LABELS}
			/>

			<AccessRuleFormDialog
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				rule={dialog.record}
				onSave={dialog.onSave}
			/>
		</div>
	)
}
