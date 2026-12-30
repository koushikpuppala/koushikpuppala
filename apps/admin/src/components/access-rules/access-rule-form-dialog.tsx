'use client'

import type { SelectOption } from 'types/components'
import type { AclRuleAction, AclRuleType } from 'types/enums'
import type { AclRuleFormDialogProps, AclRuleRow, EditorFieldErrors } from 'types/components/admin'
import { Input } from 'ui/input'
import { Select } from 'ui/select'
import { Field } from 'components/form/field'
import { useFormDialog } from 'lib/use-form-dialog'
import { FormDialog } from 'components/form/form-dialog'
import { CheckboxField } from 'components/form/checkbox-field'
import { StringListField } from 'components/form/string-list-field'

const TYPES: SelectOption<AclRuleType>[] = [
	{ label: 'IP address', value: 'IP' },
	{ label: 'CIDR block', value: 'CIDR' },
	{ label: 'User agent', value: 'USER_AGENT' },
]

const ACTIONS: SelectOption<AclRuleAction>[] = [
	{ label: 'Block', value: 'BLOCK' },
	{ label: 'Allow', value: 'ALLOW' },
]

const VALUE_HINTS: Record<AclRuleType, string> = {
	IP: '203.0.113.9',
	CIDR: '203.0.113.0/24',
	USER_AGENT: 'badbot (use * as a wildcard)',
}

const EMPTY: Partial<AclRuleRow> = {
	type: 'IP',
	value: '',
	action: 'BLOCK',
	pathPattern: '',
	priority: 0,
	exceptIps: [],
	enabled: true,
	note: '',
}

const toPayload = (form: Partial<AclRuleRow>): Partial<AclRuleRow> => ({
	type: form.type ?? 'IP',
	value: (form.value ?? '').trim(),
	action: form.action ?? 'BLOCK',
	pathPattern: form.pathPattern?.trim() || null,
	priority: form.priority ?? 0,
	exceptIps: form.exceptIps ?? [],
	enabled: form.enabled ?? true,
	note: form.note?.trim() || null,
})

const validate = (form: Partial<AclRuleRow>): EditorFieldErrors =>
	form.value?.trim() ? {} : { value: 'Enter the value to match.' }

export const AccessRuleFormDialog = ({
	open,
	onOpenChange,
	rule,
	onSave,
}: AclRuleFormDialogProps) => {
	const { form, setField, saving, saveError, fieldErrors, dirty, submit } = useFormDialog({
		open,
		record: rule,
		empty: EMPTY,
		toPayload,
		onSave,
		onOpenChange,
		fieldPrefix: 'acl',
		validate,
	})

	const type = form.type ?? 'IP'

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			title={rule?.id ? 'Edit Access Rule' : 'Add Access Rule'}
			description='Allow or block API requests by address or user agent. Rules take effect as soon as they are saved.'
			error={saveError}
			saving={saving}
			dirty={dirty}
			submitLabel='Save Rule'
			onSubmit={submit}
			className='max-w-lg'>
			<Field id='acl-type' label='Match by'>
				<Select
					id='acl-type'
					value={type}
					onChange={value => setField('type', value)}
					options={TYPES}
				/>
			</Field>

			<Field id='acl-value' label='Value' required error={fieldErrors.value}>
				<Input
					id='acl-value'
					value={form.value ?? ''}
					onChange={e => setField('value', e.target.value)}
					aria-invalid={Boolean(fieldErrors.value)}
					aria-describedby={fieldErrors.value ? 'acl-value-error' : undefined}
					placeholder={VALUE_HINTS[type]}
				/>
			</Field>

			<Field id='acl-action' label='Action'>
				<Select
					id='acl-action'
					value={form.action ?? 'BLOCK'}
					onChange={value => setField('action', value)}
					options={ACTIONS}
				/>
			</Field>

			<Field id='acl-path' label='Only for paths (Optional)'>
				<Input
					id='acl-path'
					value={form.pathPattern ?? ''}
					onChange={e => setField('pathPattern', e.target.value)}
					placeholder='/api/v1/contacts*'
				/>
			</Field>

			<Field id='acl-priority' label='Priority'>
				<Input
					id='acl-priority'
					type='number'
					min={-1000}
					max={1000}
					value={form.priority ?? 0}
					onChange={e => setField('priority', Number.parseInt(e.target.value, 10) || 0)}
				/>
			</Field>

			<StringListField
				label='Exceptions (IP addresses or CIDR blocks the rule skips)'
				items={form.exceptIps}
				onChange={items => setField('exceptIps', items)}
				placeholder='198.51.100.7'
				variant='chips'
			/>

			<Field id='acl-note' label='Note (Optional)'>
				<Input
					id='acl-note'
					value={form.note ?? ''}
					onChange={e => setField('note', e.target.value)}
					placeholder='Why this rule exists'
				/>
			</Field>

			<CheckboxField
				label='Rule is enabled'
				checked={form.enabled}
				onChange={checked => setField('enabled', checked)}
			/>
		</FormDialog>
	)
}
