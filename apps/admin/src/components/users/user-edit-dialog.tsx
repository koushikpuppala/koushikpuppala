'use client'

import type { UpdateUserPayload, UserRecord } from 'types/api'
import type { UserEditDialogProps } from 'types/components/admin'
import { useState } from 'react'
import { Select } from 'ui/select'
import { useToast } from 'lib/toast'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { usersActions } from 'actions/users'
import { Field } from 'components/form/field'
import { useFormDialog } from 'lib/use-form-dialog'
import { FormDialog } from 'components/form/form-dialog'
import { ROLE_DETAIL_OPTIONS, STATUS_DETAIL_OPTIONS } from 'components/users/user-options'

const EMPTY: Partial<UpdateUserPayload> = { role: 'EDITOR', status: 'ACTIVE' }

export const UserEditDialog = ({ user, guard, onClose, onUpdated }: UserEditDialogProps) => {
	const { notify } = useToast()
	const [confirmOpen, setConfirmOpen] = useState(false)
	const { form, setField, saving, saveError, dirty, submit } = useFormDialog<UpdateUserPayload>({
		open: Boolean(user),
		record: user,
		empty: EMPTY,
		normalize: ({ role, status }) => ({ role, status }),
		toPayload: values => values,
		onSave: async changes => {
			if (!user) return

			const res = await usersActions.update<UserRecord>(user.id, changes)

			if (res.error) throw new Error(res.error)
			if (!res.data) throw new Error('The user could not be updated.')

			notify('success', `Updated ${user.name || user.email}.`)
			onUpdated(user.id, changes.role ?? user.role, changes.status ?? user.status)
		},
		onOpenChange: open => !open && onClose(),
	})

	const name = user?.name || user?.email || 'this person'
	const changesRole = Boolean(user) && form.role !== user?.role

	return (
		<>
			<FormDialog
				open={Boolean(user)}
				onOpenChange={open => !open && onClose()}
				title='Modify Role & Permissions'
				description={`Update RBAC and account state for ${user?.email}`}
				error={saveError}
				saving={saving}
				dirty={dirty}
				submitLabel='Save Permissions'
				onSubmit={event => {
					event.preventDefault()

					if (changesRole) setConfirmOpen(true)
					else void submit()
				}}
				className='max-w-md'>
				{guard.reason && (
					<p className='text-muted-foreground border-border bg-surface-strong rounded-lg border p-3 text-xs'>
						{guard.reason}
					</p>
				)}

				<Field id='edit-user-role' label='Role Authorization'>
					<Select
						id='edit-user-role'
						aria-label='Edit user role'
						value={form.role}
						onChange={value => setField('role', value)}
						disabled={Boolean(guard.reason)}
						options={ROLE_DETAIL_OPTIONS}
						className='text-sm'
					/>
				</Field>

				<Field id='edit-user-status' label='Account Status'>
					<Select
						id='edit-user-status'
						aria-label='Edit user status'
						value={form.status}
						onChange={value => setField('status', value)}
						disabled={Boolean(guard.reason)}
						options={STATUS_DETAIL_OPTIONS}
						className='text-sm'
					/>
				</Field>
			</FormDialog>

			<ConfirmDialog
				open={confirmOpen}
				onOpenChange={setConfirmOpen}
				variant='default'
				title={`Change the role of ${name}?`}
				description={`${name} will get the ${form.role?.toLowerCase()} role as soon as you confirm.`}
				confirmLabel='Change role'
				onConfirm={() => submit()}
			/>
		</>
	)
}
