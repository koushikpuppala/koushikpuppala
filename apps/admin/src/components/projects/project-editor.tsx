'use client'

import type { SelectOption } from 'types/components'
import type { ProjectStatus } from 'types/enums'
import type { PickedMedia, Project as ProjectRecord } from 'types/models'
import type {
	EditorFieldErrors,
	ProjectEditorProps,
	RecordEditorState,
	ProjectRow as Project,
} from 'types/components/admin'
import { useState } from 'react'
import { Input } from 'ui/input'
import { Label } from 'ui/label'
import { Select } from 'ui/select'
import { Textarea } from 'ui/textarea'
import { asList } from 'lib/form-values'
import { Field } from 'components/form/field'
import { toPublishState } from 'lib/publish-state'
import { useRecordEditor } from 'lib/use-record-editor'
import { projectsActions } from 'actions/projects'
import { EditorNotFound, EditorPage } from 'components/cms/editor-page'
import { EditorSkeleton } from 'components/skeletons'
import { ErrorBanner } from 'components/ui/error-banner'
import { CheckboxField } from 'components/form/checkbox-field'
import { MediaField } from 'components/form/media-field'
import { ProjectGalleryManager } from 'components/projects/project-gallery-manager'
import { MediaPickerModal } from 'components/cms/media-picker-modal'
import { StringListField } from 'components/form/string-list-field'
import { PublishStateSelect } from 'components/form/publish-state-select'

const LIFECYCLES: SelectOption<ProjectStatus>[] = [
	{ label: 'COMPLETED', value: 'COMPLETED' },
	{ label: 'IN PROGRESS', value: 'IN_PROGRESS' },
	{ label: 'ARCHIVED', value: 'ARCHIVED' },
]

const COMPACT_SELECT = 'h-8 w-auto min-w-32 px-2.5 font-mono'

const toSlug = (value: string) =>
	value
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/(^-|-$)/g, '')

const text = (value?: string | null) => value ?? ''

const nextSlug = (mode: ProjectEditorProps['mode'], prev: Partial<Project>, title: string) =>
	mode === 'create' && (!prev.slug || prev.slug === toSlug(text(prev.title)))
		? toSlug(title)
		: prev.slug

const pickedImage = ({ id, fileName, url }: PickedMedia) => ({ id, fileName, url })

const describedBy = (id: string, error?: string) => (error ? `${id}-error` : undefined)

const headingFor = (id: string | undefined, title?: string) =>
	id ? text(title) || 'Edit project' : 'New project'

const EMPTY: Partial<Project> = {
	title: '',
	slug: '',
	subtitle: '',
	role: '',
	category: 'Full Stack',
	projectType: 'Web Application',
	shortDescription: '',
	descriptions: [],
	caseStudy: '',
	tags: [],
	technologies: [],
	github: '',
	liveUrl: '',
	featured: false,
	sortOrder: 0,
	lifecycle: 'COMPLETED',
	status: 'DRAFT',
}

const normalize = (project: Partial<Project>): Partial<Project> => ({
	...project,
	subtitle: project.subtitle || '',
	role: project.role || '',
	category: project.category || '',
	projectType: project.projectType || '',
	descriptions: asList(project.descriptions),
	tags: asList(project.tags),
	technologies: asList(project.technologies),
	github: project.github || '',
})

const toPayload = (form: Partial<Project>): Partial<ProjectRecord> => ({
	title: form.title || '',
	slug: form.slug || toSlug(form.title || ''),
	subtitle: form.subtitle || '',
	role: form.role || null,
	category: form.category || '',
	projectType: form.projectType || '',
	shortDescription: form.shortDescription || '',
	descriptions: asList(form.descriptions),
	caseStudy: form.caseStudy || null,
	tags: asList(form.tags),
	technologies: asList(form.technologies),
	github: form.github || null,
	liveUrl: form.liveUrl || null,
	thumbnailId: form.thumbnailId,
	heroImageId: form.heroImageId,
	status: form.lifecycle ?? 'COMPLETED',
	featured: Boolean(form.featured),
	sortOrder: form.sortOrder ?? 0,
	isPublished: form.status === 'PUBLISHED',
})

const LIST_HREF = '/content/projects'

const toRecordForm = (project: ProjectRecord): Partial<Project> =>
	normalize({
		...project,
		lifecycle: project.status,
		status: toPublishState(project.isPublished),
	})

const validate = (form: Partial<Project>): EditorFieldErrors => {
	const errors: EditorFieldErrors = {}

	if (!form.title?.trim()) errors.title = 'Enter a title.'
	if (!(form.slug || toSlug(form.title || ''))) errors.slug = 'Enter a slug.'

	return errors
}

const editorStateView = (editor: RecordEditorState<Partial<Project>>) => {
	if (editor.loading) return <EditorSkeleton label='project' />

	if (editor.missing)
		return <EditorNotFound backHref={LIST_HREF} backLabel='Back to projects' subject='project' />

	if (editor.loadError)
		return (
			<div className='mx-auto w-full max-w-4xl'>
				<ErrorBanner message={editor.loadError} onRetry={editor.reload} />
			</div>
		)

	return null
}

export const ProjectEditor = ({ mode }: ProjectEditorProps) => {
	const editor = useRecordEditor<Partial<Project>, Partial<ProjectRecord>, ProjectRecord>({
		mode,
		subject: 'project',
		listHref: LIST_HREF,
		fieldPrefix: 'projects',
		empty: EMPTY,
		toForm: toRecordForm,
		toPayload,
		validate,
		nameOf: payload => payload.title || 'project',
		errorField: message => (/slug/i.test(message) ? 'slug' : null),
		get: projectsActions.get,
		save: projectsActions.save,
	})
	const { id, form, setForm, setField, fieldErrors, guard, dirty, saving } = editor
	const [pickingCover, setPickingCover] = useState(false)
	const [pickingHero, setPickingHero] = useState(false)

	// The slug is the public URL, so an existing project keeps it when the title changes.
	const changeTitle = (title: string) => {
		setForm(prev => ({ ...prev, title, slug: nextSlug(mode, prev, title) }))
		setField('title', title)
	}

	const stateView = editorStateView(editor)

	if (stateView) return stateView

	return (
		<EditorPage
			title={headingFor(id, form.title)}
			description='Title, summary, stack, links and the images the public site shows.'
			backHref={LIST_HREF}
			backLabel='Projects'
			dirty={dirty}
			canSave={mode === 'create' || dirty}
			saving={saving}
			error={editor.saveError}
			submitLabel={id ? 'Save changes' : 'Create project'}
			guard={guard}
			onSubmit={editor.submit}>
			<MediaPickerModal
				open={pickingCover}
				onOpenChange={setPickingCover}
				title='Select Project Cover'
				onSelect={media =>
					setForm(prev => ({ ...prev, thumbnailId: media.id, thumbnail: pickedImage(media) }))
				}
			/>
			<MediaPickerModal
				open={pickingHero}
				onOpenChange={setPickingHero}
				title='Select Project Hero'
				onSelect={media =>
					setForm(prev => ({ ...prev, heroImageId: media.id, heroImage: pickedImage(media) }))
				}
			/>
			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='projects-title' label='Title' required error={fieldErrors.title}>
					<Input
						id='projects-title'
						value={text(form.title)}
						onChange={e => changeTitle(e.target.value)}
						aria-invalid={Boolean(fieldErrors.title)}
						aria-describedby={describedBy('projects-title', fieldErrors.title)}
						placeholder='e.g. ExpenseWise'
					/>
				</Field>
				<Field id='projects-slug' label='Slug' required error={fieldErrors.slug}>
					<Input
						id='projects-slug'
						value={text(form.slug)}
						onChange={e => setField('slug', e.target.value)}
						aria-invalid={Boolean(fieldErrors.slug)}
						aria-describedby={describedBy('projects-slug', fieldErrors.slug)}
						placeholder='expensewise'
					/>
				</Field>
			</div>

			<Field id='projects-role' label='Your role'>
				<Input
					id='projects-role'
					value={text(form.role)}
					onChange={e => setField('role', e.target.value)}
					placeholder='e.g. Primary developer of the web platform'
				/>
			</Field>

			<div className='grid gap-4 sm:grid-cols-3'>
				<Field id='projects-subtitle' label='Subtitle'>
					<Input
						id='projects-subtitle'
						value={text(form.subtitle)}
						onChange={e => setField('subtitle', e.target.value)}
						placeholder='AI-Powered Financial Intelligence'
					/>
				</Field>
				<Field id='projects-category' label='Category'>
					<Input
						id='projects-category'
						value={text(form.category)}
						onChange={e => setField('category', e.target.value)}
						placeholder='FULL STACK & AI'
					/>
				</Field>
				<Field id='projects-project-type' label='Project Type'>
					<Input
						id='projects-project-type'
						value={text(form.projectType)}
						onChange={e => setField('projectType', e.target.value)}
						placeholder='Financial Platform'
					/>
				</Field>
			</div>

			<Field id='projects-short-summary' label='Short Summary'>
				<Input
					id='projects-short-summary'
					value={text(form.shortDescription)}
					onChange={e => setField('shortDescription', e.target.value)}
					placeholder='One sentence high-level summary…'
				/>
			</Field>

			<StringListField
				label='Detailed Overview Bullets'
				items={form.descriptions}
				onChange={items => setField('descriptions', items)}
				placeholder='Add feature/architecture description bullet…'
			/>

			<Field id='projects-case-study-narrative' label='Case Study Narrative'>
				<Textarea
					id='projects-case-study-narrative'
					value={text(form.caseStudy)}
					onChange={e => setField('caseStudy', e.target.value)}
					rows={4}
					placeholder='Architectural overview, key engineering decisions, throughput metrics…'
				/>
			</Field>

			<StringListField
				variant='chips'
				chipVariant='outline'
				label='Search & Filter Tags'
				items={form.tags}
				onChange={items => setField('tags', items)}
				placeholder='Add filter tag (e.g. Next.js 16, Redis)…'
			/>

			<StringListField
				variant='chips'
				label='Tech Stack Badges'
				items={form.technologies}
				onChange={items => setField('technologies', items)}
				placeholder='Add technology tag (e.g. Docker, PostgreSQL)…'
			/>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='projects-github-repository' label='GitHub Repository'>
					<Input
						id='projects-github-repository'
						value={text(form.github)}
						onChange={e => setField('github', e.target.value)}
						placeholder='https://github.com/…'
					/>
				</Field>
				<Field id='projects-live-production-url' label='Live Production URL'>
					<Input
						id='projects-live-production-url'
						value={text(form.liveUrl)}
						onChange={e => setField('liveUrl', e.target.value)}
						placeholder='https://…'
					/>
				</Field>
			</div>

			<div className='grid gap-4 sm:grid-cols-2'>
				<Field id='projects-display-order' label='Display order (lower comes first)'>
					<Input
						id='projects-display-order'
						type='number'
						min={0}
						value={form.sortOrder ?? 0}
						onChange={e =>
							setField('sortOrder', Math.max(0, Number.parseInt(e.target.value, 10) || 0))
						}
					/>
				</Field>
			</div>

			<MediaField
				label='Cover Visual (listings)'
				url={form.thumbnail?.url}
				alt='Cover'
				buttonLabel='Select Cover from S3'
				onPick={() => setPickingCover(true)}
			/>

			<MediaField
				label='Hero Visual (detail page)'
				url={form.heroImage?.url}
				alt='Hero'
				buttonLabel='Select Hero from S3'
				onPick={() => setPickingHero(true)}
			/>

			{id ? (
				<ProjectGalleryManager
					key={id}
					projectId={id}
					cover={form.heroImage?.url || form.thumbnail?.url}
					items={form.gallery ?? []}
				/>
			) : (
				<p className='text-muted-foreground text-caption'>
					Save the project first to add gallery images.
				</p>
			)}

			<div className='border-border flex items-center justify-between border-t pt-2'>
				<CheckboxField
					label='Feature on Homepage'
					checked={form.featured}
					onChange={checked => setField('featured', checked)}
					className='font-medium'
				/>

				<div className='flex items-center gap-2'>
					<Label htmlFor='projects-status' className='text-xs'>
						Status:
					</Label>
					<PublishStateSelect
						id='projects-status'
						value={form.status}
						onChange={value => setField('status', value)}
						className={COMPACT_SELECT}
					/>
				</div>

				<div className='flex items-center gap-2'>
					<Label htmlFor='projects-lifecycle' className='text-xs'>
						Lifecycle:
					</Label>
					<Select
						id='projects-lifecycle'
						value={form.lifecycle || 'COMPLETED'}
						onChange={value => setField('lifecycle', value)}
						options={LIFECYCLES}
						className={COMPACT_SELECT}
					/>
				</div>
			</div>
		</EditorPage>
	)
}
