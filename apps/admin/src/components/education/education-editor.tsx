'use client'

import type { Education as EducationRecord } from 'types/models'
import type {
	EditorFieldErrors,
	EducationRow as Education,
	RecordEditorProps,
} from 'types/components/admin'
import { Input } from 'ui/input'
import { DatePicker } from 'ui/date-picker'
import { Field } from 'components/form/field'
import { toPublishState } from 'lib/publish-state'
import { asList, dateValue } from 'lib/form-values'
import { useRecordEditor } from 'lib/use-record-editor'
import { educationActions } from 'actions/education'
import { EditorNotFound, EditorPage } from 'components/cms/editor-page'
import { EditorSkeleton } from 'components/skeletons'
import { ErrorBanner } from 'components/ui/error-banner'
import { StringListField } from 'components/form/string-list-field'
import { PublishStateSelect } from 'components/form/publish-state-select'

const LIST_HREF = '/content/education'

const EMPTY: Partial<Education> = {
	university: '',
	degree: '',
	fieldOfStudy: '',
	location: '',
	startDate: '',
	endDate: '',
	isCurrent: false,
	description: [],
	achievements: [],
	website: '',
	status: 'DRAFT',
}

const toForm = (record: EducationRecord): Partial<Education> => ({
	...record,
	description: asList(record.description),
	achievements: asList(record.achievements),
	status: toPublishState(record.isPublished),
})

const toPayload = (form: Partial<Education>): Partial<EducationRecord> => ({
	degree: form.degree || '',
	fieldOfStudy: form.fieldOfStudy || '',
	university: form.university || '',
	location: form.location || '',
	startDate: form.startDate || '',
	endDate: form.isCurrent ? null : form.endDate || null,
	isCurrent: Boolean(form.isCurrent),
	description: asList(form.description),
	achievements: asList(form.achievements),
	website: form.website || null,
	isPublished: form.status === 'PUBLISHED',
})

const validate = (form: Partial<Education>): EditorFieldErrors => {
	const errors: EditorFieldErrors = {}

	if (!form.university?.trim()) errors.university = 'Enter the institution.'
	if (!form.degree?.trim()) errors.degree = 'Enter the degree.'
	if (!form.startDate) errors.startDate = 'Choose a start date.'
	else if (form.endDate && dateValue(form.endDate) < dateValue(form.startDate))
		errors.endDate = 'The end date cannot be before the start date.'

	return errors
}

export const EducationEditor = ({ mode }: RecordEditorProps) => {
	const editor = useRecordEditor<Partial<Education>, Partial<EducationRecord>, EducationRecord>({
		mode,
		subject: 'education entry',
		listHref: LIST_HREF,
		fieldPrefix: 'education',
		empty: EMPTY,
		toForm,
		toPayload,
		validate,
		nameOf: payload => payload.degree || 'education',
		errorField: message => (/end date/i.test(message) ? 'endDate' : null),
		get: educationActions.get,
		save: educationActions.save,
	})
	const { id, form, setField, fieldErrors } = editor

	if (editor.loading) return <EditorSkeleton label='education' />

	if (editor.missing)
		return (
			<EditorNotFound
				backHref={LIST_HREF}
				backLabel='Back to education'
				subject='education entry'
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
			title={id ? form.degree || 'Edit education' : 'New education'}
			description='Institution, degree, coursework and honors.'
			backHref={LIST_HREF}
			backLabel='Education'
			dirty={editor.dirty}
			canSave={mode === 'create' || editor.dirty}
			saving={editor.saving}
			error={editor.saveError}
			submitLabel={id ? 'Save changes' : 'Create education'}
			guard={editor.guard}
			onSubmit={editor.submit}>
			<Field
				id='education-university'
				label='University / Institution Name'
				required
				error={fieldErrors.university}>
				<Input
					id='education-university'
					value={form.university || ''}
					onChange={e => setField('university', e.target.value)}
					aria-invalid={Boolean(fieldErrors.university)}
					aria-describedby={fieldErrors.university ? 'education-university-error' : undefined}
					placeholder='e.g. Indian Institute of Information Technology Raichur'
				/>
			</Field>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='education-degree' label='Degree' required error={fieldErrors.degree}>
					<Input
						id='education-degree'
						value={form.degree || ''}
						onChange={e => setField('degree', e.target.value)}
						aria-invalid={Boolean(fieldErrors.degree)}
						aria-describedby={fieldErrors.degree ? 'education-degree-error' : undefined}
						placeholder='Bachelor of Technology (B.Tech)'
					/>
				</Field>
				<Field id='education-fieldOfStudy' label='Major / Field of Study'>
					<Input
						id='education-fieldOfStudy'
						value={form.fieldOfStudy || ''}
						onChange={e => setField('fieldOfStudy', e.target.value)}
						placeholder='Computer Science and Engineering'
					/>
				</Field>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='education-location' label='Location'>
					<Input
						id='education-location'
						value={form.location || ''}
						onChange={e => setField('location', e.target.value)}
						placeholder='Raichur, Karnataka, India'
					/>
				</Field>
				<Field id='education-website' label='Website URL'>
					<Input
						id='education-website'
						value={form.website || ''}
						onChange={e => setField('website', e.target.value)}
						placeholder='https://iiitr.ac.in'
					/>
				</Field>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='education-startDate' label='Start Date' required error={fieldErrors.startDate}>
					<DatePicker
						id='education-startDate'
						value={dateValue(form.startDate)}
						onChange={value => setField('startDate', value)}
					/>
				</Field>
				<Field id='education-endDate' label='Graduation / End Date' error={fieldErrors.endDate}>
					<DatePicker
						id='education-endDate'
						value={dateValue(form.endDate)}
						min={dateValue(form.startDate) || undefined}
						onChange={value => setField('endDate', value)}
					/>
				</Field>
			</div>

			<Field id='education-status' label='Status'>
				<PublishStateSelect
					id='education-status'
					value={form.status}
					onChange={value => setField('status', value)}
				/>
			</Field>

			<StringListField
				label='Coursework & Overview Bullets'
				items={form.description}
				onChange={items => setField('description', items)}
				placeholder='Add coursework bullet…'
			/>

			<StringListField
				label='Academic Achievements'
				items={form.achievements}
				onChange={items => setField('achievements', items)}
				placeholder='Add academic honor or leadership milestone…'
			/>
		</EditorPage>
	)
}
