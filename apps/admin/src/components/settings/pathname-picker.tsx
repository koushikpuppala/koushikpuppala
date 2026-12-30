import type { PathnamePickerProps } from 'types/components/admin'
import { Select } from 'ui/select'
import { Field } from 'components/form/field'
import { EditorPanel } from 'components/cms/editor-panel'

export const PathnamePicker = ({ form, routes, savedKeys, onSelect }: PathnamePickerProps) => (
	<EditorPanel title='Page'>
		<Field id='settings-key' label='Page to edit'>
			<Select
				id='settings-key'
				aria-label='Page to edit'
				value={form.key}
				onChange={onSelect}
				options={routes.map(route => ({
					value: route.key,
					label: savedKeys.includes(route.key) ? route.label : `${route.label} (not saved yet)`,
				}))}
				className='font-mono text-xs'
			/>
		</Field>
		<p className='text-muted-foreground text-xs'>
			{savedKeys.includes(form.key)
				? 'This page has saved settings. Changes apply when you save.'
				: 'This page has no saved settings yet. They are created when you save.'}
		</p>
	</EditorPanel>
)
