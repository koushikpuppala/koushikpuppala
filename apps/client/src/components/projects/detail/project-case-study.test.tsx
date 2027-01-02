import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProjectCaseStudy } from 'components/projects/detail/project-case-study'

const base = {
	id: 'p1',
	slug: 'travel',
	title: 'Travel',
	subtitle: 'Flights',
	category: 'Travel',
	projectType: 'Product',
	featured: false,
	status: 'COMPLETED',
	shortDescription: 'Flights',
	descriptions: [],
	tags: [],
	technologies: [],
	sortOrder: 0,
} as const

describe('ProjectCaseStudy', () => {
	it('renders ## lines as headings, other lines as paragraphs, and the bullets under What I built', () => {
		render(
			<ProjectCaseStudy
				project={
					{
						...base,
						caseStudy: '## Context\nWhy it exists.\n## Decisions\nWhat I chose.',
						descriptions: ['Built the search UI.', 'Set up Docker builds.'],
					} as never
				}
			/>,
		)

		expect(screen.getByRole('heading', { name: 'Context' })).toBeInTheDocument()
		expect(screen.getByRole('heading', { name: 'Decisions' })).toBeInTheDocument()
		expect(screen.getByText('Why it exists.')).toBeInTheDocument()
		expect(screen.getByRole('heading', { name: 'What I built' })).toBeInTheDocument()
		expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual([
			'Built the search UI.',
			'Set up Docker builds.',
		])
	})

	it('omits What I built when the project has no bullets', () => {
		render(<ProjectCaseStudy project={{ ...base, caseStudy: 'Just a paragraph.' } as never} />)

		expect(screen.queryByRole('heading', { name: 'What I built' })).not.toBeInTheDocument()
	})
})
