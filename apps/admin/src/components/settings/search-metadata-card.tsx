import type { MetadataFieldsProps } from 'types/components/admin'
import { Input } from 'ui/input'
import { Select } from 'ui/select'
import { Textarea } from 'ui/textarea'
import { SEO_DESCRIPTION_LIMIT, SEO_TITLE_LIMIT } from 'constants/seo'
import { EditorPanel } from 'components/cms/editor-panel'
import { Field } from 'components/form/field'
import { ROBOTS_OPTIONS } from 'components/settings/settings-presets'

const HINT = 'text-muted-foreground text-caption'

export const SearchMetadataCard = ({ form, setField }: MetadataFieldsProps) => (
	<EditorPanel title='Search metadata'>
		<Field id='settings-title' label='Title' required>
			<Input
				id='settings-title'
				required
				placeholder='Page Title'
				value={form.title}
				onChange={e => setField('title', e.target.value)}
			/>
			<p className={HINT}>
				Search results cut the title at {SEO_TITLE_LIMIT} characters. Now {form.title.length}.
			</p>
		</Field>

		<Field id='settings-description' label='Description' required>
			<Textarea
				id='settings-description'
				required
				rows={3}
				placeholder='Summary for search engines...'
				value={form.description}
				onChange={e => setField('description', e.target.value)}
			/>
			<p className={HINT}>
				Search results cut the description at {SEO_DESCRIPTION_LIMIT} characters. Now{' '}
				{form.description.length}.
			</p>
		</Field>

		<div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
			<Field id='settings-canonical' label='Canonical URL' required>
				<Input
					id='settings-canonical'
					required
					placeholder='https://koushikpuppala.com'
					value={form.canonicalUrl}
					onChange={e => setField('canonicalUrl', e.target.value)}
				/>
			</Field>
			<Field id='settings-robots' label='Robots'>
				<Select
					id='settings-robots'
					aria-label='Robots directives'
					value={form.robots}
					onChange={value => setField('robots', value)}
					options={ROBOTS_OPTIONS}
					className='text-sm'
				/>
			</Field>
		</div>
	</EditorPanel>
)
