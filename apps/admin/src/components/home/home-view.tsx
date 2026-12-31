'use client'

import type { HomeContent } from 'types/models'
import { useState } from 'react'
import { Input } from 'ui/input'
import { Textarea } from 'ui/textarea'
import { DTO_FIELDS } from 'types/api'
import { pickFields } from 'lib/utils'
import { asList } from 'lib/form-values'
import { homeActions } from 'actions/home'
import { HomePreview } from 'components/home/home-preview'
import { EditorPanel } from 'components/cms/editor-panel'
import { Field } from 'components/form/field'
import { MediaField } from 'components/form/media-field'
import { SingletonFormSkeleton } from 'components/skeletons'
import { useSingletonEditor } from 'lib/use-singleton-editor'
import { SingletonEditor } from 'components/cms/singleton-editor'
import { MediaPickerModal } from 'components/cms/media-picker-modal'
import { StringListField } from 'components/form/string-list-field'

const EMPTY: HomeContent = {
	title: '',
	separator: '|',
	subtitles: [],
	content: '',
	ctaLabel: '',
	ctaUrl: '',
	secondaryCtaLabel: '',
	secondaryCtaUrl: '',
	featuredSkills: [],
	stats: null,
	profileImageUrl: '',
	isPublished: false,
}

const fromRecord = (home: HomeContent): HomeContent => ({
	id: home.id,
	title: home.title || '',
	separator: home.separator || '|',
	subtitles: asList(home.subtitles),
	content: home.content || '',
	ctaLabel: home.ctaLabel || '',
	ctaUrl: home.ctaUrl || '',
	secondaryCtaLabel: home.secondaryCtaLabel || '',
	secondaryCtaUrl: home.secondaryCtaUrl || '',
	featuredSkills: asList(home.featuredSkills),
	stats: home.stats || null,
	profileImageId: home.profileImageId,
	profileImageUrl: home.profileImage?.url || '',
	isPublished: Boolean(home.isPublished),
})

const toPayload = ({ stats, ...rest }: HomeContent) =>
	pickFields(stats ? { ...rest, stats } : rest, DTO_FIELDS.home)

export const HomeView = () => {
	const [pickingImage, setPickingImage] = useState(false)
	const editor = useSingletonEditor({
		actions: homeActions,
		empty: EMPTY,
		fromRecord,
		toPayload,
		validate: home => (home.title.trim() ? null : 'Hero title is required.'),
		label: 'Homepage',
		loadError: 'Failed to load homepage content from API.',
		saveError: 'Failed to save homepage content.',
	})
	const { content, change, update } = editor

	return (
		<SingletonEditor
			skeleton={<SingletonFormSkeleton layout='home' />}
			title='Home page'
			description='The hero, featured skills and buttons on your home page.'
			isDirty={editor.isDirty}
			loading={editor.loading}
			saving={editor.saving}
			error={editor.error}
			onRetry={editor.reload}
			onSave={editor.save}
			onDiscard={editor.discard}
			updatedAt={editor.updatedAt}
			notice={editor.notice}
			isPublished={Boolean(content.isPublished)}
			canPublish={Boolean(content.id)}
			publishing={editor.publishing}
			onTogglePublish={editor.togglePublish}
			preview={<HomePreview content={content} />}
			rail={
				<EditorPanel title='Hero image'>
					<MediaField
						variant='large'
						label='Profile image'
						url={content.profileImageUrl}
						alt='Hero profile'
						buttonLabel='Choose image'
						hint='Square, PNG or WebP'
						onPick={() => setPickingImage(true)}
					/>
				</EditorPanel>
			}>
			<EditorPanel title='Hero' description='The first thing visitors see on the home page.'>
				<div className='grid gap-6 sm:grid-cols-3'>
					<Field id='home-title' label='Hero title' required className='sm:col-span-2'>
						<Input
							id='home-title'
							value={content.title}
							onChange={e => change('title', e.target.value)}
							required
							placeholder='e.g. KOUSHIK PUPPALA'
						/>
					</Field>
					<Field id='home-separator' label='Separator'>
						<Input
							id='home-separator'
							value={content.separator ?? '|'}
							onChange={e => change('separator', e.target.value)}
							placeholder='|'
						/>
					</Field>
				</div>

				<StringListField
					label='Role subtitles'
					items={content.subtitles}
					onChange={items => change('subtitles', items)}
					placeholder='Add a role…'
				/>

				<Field id='home-content' label='Bio'>
					<Textarea
						id='home-content'
						value={content.content}
						onChange={e => change('content', e.target.value)}
						rows={4}
						placeholder='A short introduction under your name…'
					/>
				</Field>
			</EditorPanel>

			<EditorPanel title='Featured stack' description='Badges shown under the hero text.'>
				<StringListField
					variant='chips'
					label='Featured skills'
					items={content.featuredSkills}
					onChange={items => change('featuredSkills', items)}
					placeholder='Add a skill (e.g. Next.js)…'
				/>
			</EditorPanel>

			<EditorPanel title='Calls to action' description='The two buttons under the hero text.'>
				<div className='grid gap-6 sm:grid-cols-2'>
					<Field id='home-cta-label' label='Primary label'>
						<Input
							id='home-cta-label'
							value={content.ctaLabel}
							onChange={e => change('ctaLabel', e.target.value)}
							placeholder='Explore Selected Work'
						/>
					</Field>
					<Field id='home-cta-url' label='Primary link'>
						<Input
							id='home-cta-url'
							value={content.ctaUrl}
							onChange={e => change('ctaUrl', e.target.value)}
							placeholder='#projects'
						/>
					</Field>
					<Field id='home-secondary-cta-label' label='Secondary label'>
						<Input
							id='home-secondary-cta-label'
							value={content.secondaryCtaLabel ?? ''}
							onChange={e => change('secondaryCtaLabel', e.target.value)}
							placeholder='Get In Touch'
						/>
					</Field>
					<Field id='home-secondary-cta-url' label='Secondary link'>
						<Input
							id='home-secondary-cta-url'
							value={content.secondaryCtaUrl ?? ''}
							onChange={e => change('secondaryCtaUrl', e.target.value)}
							placeholder='#contact'
						/>
					</Field>
				</div>
			</EditorPanel>

			<MediaPickerModal
				open={pickingImage}
				onOpenChange={setPickingImage}
				title='Select Hero Profile Image'
				onSelect={media =>
					update(current => ({ ...current, profileImageUrl: media.url, profileImageId: media.id }))
				}
			/>
		</SingletonEditor>
	)
}
