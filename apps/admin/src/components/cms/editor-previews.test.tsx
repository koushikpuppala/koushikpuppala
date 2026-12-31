import type { AboutContent, HomeContent, ResumeRecord } from 'types/models'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AboutPreview } from 'components/about/about-preview'
import { PublishingCard } from 'components/cms/publishing-card'
import { SingletonEditor } from 'components/cms/singleton-editor'
import { HomePreview } from 'components/home/home-preview'
import { ResumePreview } from 'components/resume/resume-preview'

const home = (over: Partial<HomeContent>): HomeContent =>
	({
		title: '',
		subtitles: [],
		content: '',
		ctaLabel: '',
		ctaUrl: '',
		featuredSkills: [],
		profileImageUrl: '',
		...over,
	}) as HomeContent

const about = (over: Partial<AboutContent>): AboutContent =>
	({
		title: '',
		content: '',
		highlights: [],
		stats: [],
		profileImageUrl: '',
		...over,
	}) as AboutContent

describe('HomePreview', () => {
	it('asks for input when nothing is filled in', () => {
		render(<HomePreview content={home({})} />)

		expect(screen.getByText('Start typing to see the hero.')).toBeInTheDocument()
	})

	it('shows only the fields that have a value', () => {
		render(
			<HomePreview
				content={home({
					title: 'Ada Lovelace',
					subtitles: ['Engineer', ''],
					ctaLabel: 'See work',
					featuredSkills: ['TypeScript'],
				})}
			/>,
		)

		expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
		expect(screen.getByText('Engineer')).toBeInTheDocument()
		expect(screen.getByText('See work')).toBeInTheDocument()
		expect(screen.getByText('TypeScript')).toBeInTheDocument()
		expect(screen.queryByText('Get In Touch')).not.toBeInTheDocument()
	})
})

describe('AboutPreview', () => {
	it('lists the ways of working and only stats that have a value', () => {
		render(
			<AboutPreview
				content={about({
					title: 'About me',
					highlights: ['Ship small'],
					stats: [
						{ label: 'Years', value: '6' },
						{ label: 'Empty', value: '' },
					],
				})}
			/>,
		)

		expect(screen.getByText('Ship small')).toBeInTheDocument()
		expect(screen.getByText('Years')).toBeInTheDocument()
		expect(screen.queryByText('Empty')).not.toBeInTheDocument()
	})
})

describe('ResumePreview', () => {
	it('shows the title, version and file size', () => {
		render(
			<ResumePreview
				resume={
					{
						title: 'CV',
						versionName: '2026.1',
						fileSize: 2 * 1024 * 1024,
						media: { id: 'm1', fileName: 'cv.pdf', url: 'https://cdn.test/resume/cv.pdf' },
					} as ResumeRecord
				}
			/>,
		)

		expect(screen.getByText('2026.1')).toBeInTheDocument()
		expect(screen.getByText('cv.pdf')).toBeInTheDocument()
		expect(screen.getByText('2.0 MB')).toBeInTheDocument()
	})
})

describe('PublishingCard', () => {
	it('shows the saved time, the status and an extra fact', () => {
		render(
			<PublishingCard
				isPublished
				showStatus
				updatedAt='2026-12-30T10:15:00.000Z'
				meta='12 downloads'
			/>,
		)

		expect(screen.getByText('Live')).toBeInTheDocument()
		expect(screen.getByText(/Dec 30, 2026/)).toBeInTheDocument()
		expect(screen.getByText('12 downloads')).toBeInTheDocument()
	})

	it('says never when the record was not saved yet and hides the status', () => {
		render(<PublishingCard isPublished={false} showStatus={false} />)

		expect(screen.getByText('Never')).toBeInTheDocument()
		expect(screen.queryByText('Not live')).not.toBeInTheDocument()
	})
})

describe('SingletonEditor rail', () => {
	it('puts the rail and the preview beside the form', () => {
		render(
			<SingletonEditor
				title='Home page'
				onSave={vi.fn()}
				rail={<p>Image picker</p>}
				preview={<p>Hero preview</p>}>
				<p>Form fields</p>
			</SingletonEditor>,
		)

		const aside = screen.getByRole('complementary', { name: 'Preview and status' })

		expect(aside).toHaveTextContent('Image picker')
		expect(aside).toHaveTextContent('Hero preview')
		expect(aside).not.toHaveTextContent('Form fields')
	})
})
