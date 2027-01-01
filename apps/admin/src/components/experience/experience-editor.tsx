'use client'

import type { SelectOption } from 'types/components'
import type { EmploymentType } from 'types/enums'
import type { Experience as ExperienceRecord } from 'types/models'
import type {
	EditorFieldErrors,
	ExperienceRow as Experience,
	RecordEditorProps,
} from 'types/components/admin'
import { Input } from 'ui/input'
import { Select } from 'ui/select'
import { DatePicker } from 'ui/date-picker'
import { Field } from 'components/form/field'
import { toPublishState } from 'lib/publish-state'
import { asList, dateValue } from 'lib/form-values'
import { useRecordEditor } from 'lib/use-record-editor'
import { experienceActions } from 'actions/experience'
import { EditorNotFound, EditorPage } from 'components/cms/editor-page'
import { EditorSkeleton } from 'components/skeletons'
import { ErrorBanner } from 'components/ui/error-banner'
import { CheckboxField } from 'components/form/checkbox-field'
import { StringListField } from 'components/form/string-list-field'
import { PublishStateSelect } from 'components/form/publish-state-select'

const LIST_HREF = '/content/experience'

const EMPLOYMENT_TYPES: SelectOption<EmploymentType>[] = [
	{ label: 'Full time', value: 'FULL_TIME' },
	{ label: 'Part time', value: 'PART_TIME' },
	{ label: 'Internship', value: 'INTERN' },
	{ label: 'Contract', value: 'CONTRACT' },
	{ label: 'Freelance', value: 'FREELANCE' },
]

const EMPTY: Partial<Experience> = {
	organization: '',
	title: '',
	location: '',
	employmentType: 'FULL_TIME',
	startDate: '',
	endDate: '',
	isCurrent: false,
	featured: false,
	sortOrder: 0,
	description: [],
	achievements: [],
	technologies: [],
	website: '',
	status: 'DRAFT',
}

const toForm = (record: ExperienceRecord): Partial<Experience> => ({
	...record,
	description: asList(record.description),
	achievements: asList(record.achievements),
	technologies: asList(record.technologies),
	employmentType: record.employmentType || 'FULL_TIME',
	status: toPublishState(record.isPublished),
})

const toPayload = (form: Partial<Experience>): Partial<ExperienceRecord> => ({
	title: form.title || '',
	organization: form.organization || '',
	location: form.location || '',
	employmentType: form.employmentType || 'FULL_TIME',
	startDate: form.startDate || '',
	endDate: form.isCurrent ? null : form.endDate || null,
	isCurrent: Boolean(form.isCurrent),
	featured: Boolean(form.featured),
	sortOrder: form.sortOrder ?? 0,
	description: asList(form.description),
	achievements: asList(form.achievements),
	technologies: asList(form.technologies),
	website: form.website || null,
	isPublished: form.status === 'PUBLISHED',
})

const validate = (form: Partial<Experience>): EditorFieldErrors => {
	const errors: EditorFieldErrors = {}

	if (!form.title?.trim()) errors.title = 'Enter the role title.'
	if (!form.organization?.trim()) errors.organization = 'Enter the organization.'
	if (!form.startDate) errors.startDate = 'Choose a start date.'
	else if (form.endDate && !form.isCurrent && dateValue(form.endDate) < dateValue(form.startDate))
		errors.endDate = 'The end date cannot be before the start date.'

	return errors
}

export const ExperienceEditor = ({ mode }: RecordEditorProps) => {
	const editor = useRecordEditor<Partial<Experience>, Partial<ExperienceRecord>, ExperienceRecord>({
		mode,
		subject: 'experience entry',
		listHref: LIST_HREF,
		fieldPrefix: 'experience',
		empty: EMPTY,
		toForm,
		toPayload,
		validate,
		nameOf: payload => payload.title || 'experience',
		errorField: message => (/end date/i.test(message) ? 'endDate' : null),
		get: experienceActions.get,
		save: experienceActions.save,
	})
	const { id, form, setForm, setField, fieldErrors } = editor

	if (editor.loading) return <EditorSkeleton label='experience' />

	if (editor.missing)
		return (
			<EditorNotFound
				backHref={LIST_HREF}
				backLabel='Back to experience'
				subject='experience entry'
			/>
		)

	if (editor.loadError)
		return (
			<div className='mx-auto w-full max-w-4xl'>
				<ErrorBanner message={editor.loadError} onRetry={editor.reload} />
			</div>
		)

	return (
		<EditorPage
			title={id ? form.title || 'Edit experience' : 'New experience'}
			description='Career milestones, roles, technologies and achievements.'
			backHref={LIST_HREF}
			backLabel='Experience'
			dirty={editor.dirty}
			canSave={mode === 'create' || editor.dirty}
			saving={editor.saving}
			error={editor.saveError}
			submitLabel={id ? 'Save changes' : 'Create experience'}
			guard={editor.guard}
			onSubmit={editor.submit}>
			<div className='grid gap-4 sm:grid-cols-2'>
				<Field
					id='experience-organization'
					label='Organization'
					required
					error={fieldErrors.organization}>
					<Input
						id='experience-organization'
						value={form.organization || ''}
						onChange={e => setField('organization', e.target.value)}
						aria-invalid={Boolean(fieldErrors.organization)}
						aria-describedby={
							fieldErrors.organization ? 'experience-organization-error' : undefined
						}
						placeholder='e.g. Upraised'
					/>
				</Field>
				<Field id='experience-title' label='Role Title' required error={fieldErrors.title}>
					<Input
						id='experience-title'
						value={form.title || ''}
						onChange={e => setField('title', e.target.value)}
						aria-invalid={Boolean(fieldErrors.title)}
						aria-describedby={fieldErrors.title ? 'experience-title-error' : undefined}
						placeholder='e.g. Software Engineer'
					/>
				</Field>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='experience-location' label='Location'>
					<Input
						id='experience-location'
						value={form.location || ''}
						onChange={e => setField('location', e.target.value)}
						placeholder='Bengaluru, Karnataka, India'
					/>
				</Field>
				<Field id='experience-employmentType' label='Employment Type'>
					<Select
						id='experience-employmentType'
						value={form.employmentType || 'FULL_TIME'}
						onChange={value => setField('employmentType', value)}
						options={EMPLOYMENT_TYPES}
					/>
				</Field>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='experience-startDate' label='Start Date' required error={fieldErrors.startDate}>
					<DatePicker
						id='experience-startDate'
						value={dateValue(form.startDate)}
						onChange={value => setField('startDate', value)}
					/>
				</Field>
				<Field id='experience-endDate' label='End Date' error={fieldErrors.endDate}>
					<DatePicker
						id='experience-endDate'
						value={dateValue(form.endDate)}
						min={dateValue(form.startDate) || undefined}
						disabled={Boolean(form.isCurrent)}
						onChange={value => setField('endDate', value)}
					/>
				</Field>
			</div>

			<Field id='experience-display-order' label='Display order (lower comes first)'>
				<Input
					id='experience-display-order'
					type='number'
					min={0}
					value={form.sortOrder ?? 0}
					onChange={e =>
						setField('sortOrder', Math.max(0, Number.parseInt(e.target.value, 10) || 0))
					}
				/>
			</Field>

			<Field id='experience-website' label='Organization Website URL'>
				<Input
					id='experience-website'
					value={form.website || ''}
					onChange={e => setField('website', e.target.value)}
					placeholder='https://upraised.co'
				/>
			</Field>

			<div className='flex flex-wrap items-center justify-between gap-3 pt-1'>
				<CheckboxField
					label='Currently working here'
					checked={form.isCurrent}
					onChange={checked =>
						setForm(prev => ({
							...prev,
							isCurrent: checked,
							endDate: checked ? null : prev.endDate,
						}))
					}
				/>
				<CheckboxField
					label='Feature on portfolio'
					checked={form.featured}
					onChange={checked => setField('featured', checked)}
				/>
			</div>

			<Field id='experience-status' label='Status'>
				<PublishStateSelect
					id='experience-status'
					value={form.status}
					onChange={value => setField('status', value)}
				/>
			</Field>

			<StringListField
				label='Role Responsibilities'
				items={form.description}
				onChange={items => setField('description', items)}
				placeholder='Add role responsibility bullet…'
			/>

			<StringListField
				label='Measurable Achievements'
				items={form.achievements}
				onChange={items => setField('achievements', items)}
				placeholder='Add measurable impact bullet…'
			/>

			<StringListField
				variant='chips'
				label='Technologies Used'
				items={form.technologies}
				onChange={items => setField('technologies', items)}
				placeholder='Add technology (e.g. Next.js, PostgreSQL)…'
			/>
		</EditorPage>
	)
}
