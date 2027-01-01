import userEvent from '@testing-library/user-event'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProjectGallery } from 'components/projects/detail/project-gallery'

const base = {
	id: 'p1',
	slug: 'factory-erp',
	title: 'Factory ERP',
	subtitle: 'ERP',
	category: 'ERP',
	projectType: 'Product',
	featured: true,
	status: 'COMPLETED',
	shortDescription: 'Factory system',
	descriptions: [],
	tags: [],
	technologies: [],
	sortOrder: 0,
} as const

const withImages = (gallery: { id: string; url: string; altText?: string; caption?: string }[]) =>
	({ ...base, heroImageUrl: '/cover.webp', gallery }) as never

const shown = () => screen.getAllByRole('img')[0]

describe('ProjectGallery', () => {
	it('shows only the cover, with no controls, when there are no other images', () => {
		render(<ProjectGallery project={{ ...base, heroImageUrl: '/cover.webp' } as never} />)

		expect(shown()).toHaveAttribute('src', expect.stringContaining('cover.webp'))
		expect(screen.queryByRole('button', { name: /next image/i })).not.toBeInTheDocument()
		expect(screen.queryByRole('list')).not.toBeInTheDocument()
	})

	it('draws the artwork when there is no cover and no gallery', () => {
		const { container } = render(<ProjectGallery project={base as never} />)

		expect(container.querySelector('svg')).not.toBeNull()
		expect(screen.queryByRole('img')).not.toBeInTheDocument()
	})

	it('puts the cover first, then the gallery in order, and skips a copy of the cover', () => {
		render(
			<ProjectGallery
				project={withImages([
					{ id: 'g1', url: '/one.webp', altText: 'Stock screen' },
					{ id: 'g2', url: '/cover.webp' },
					{ id: 'g3', url: '/two.webp', caption: 'Reports' },
				])}
			/>,
		)

		expect(screen.getAllByRole('button', { name: /^show image/i })).toHaveLength(3)
		expect(screen.getByRole('button', { name: /show image 1 of 3/i })).toHaveAttribute(
			'aria-current',
			'true',
		)
	})

	it('moves with the buttons and the arrow keys, wrapping at both ends', async () => {
		render(
			<ProjectGallery
				project={withImages([
					{ id: 'g1', url: '/one.webp', altText: 'Stock screen' },
					{ id: 'g2', url: '/two.webp', caption: 'Reports' },
				])}
			/>,
		)

		await userEvent.click(screen.getByRole('button', { name: /next image/i }))
		expect(shown()).toHaveAttribute('src', expect.stringContaining('one.webp'))
		expect(shown()).toHaveAccessibleName('Stock screen')
		expect(screen.getByText('Image 2 of 3')).toBeInTheDocument()

		fireEvent.keyDown(screen.getByRole('group'), { key: 'ArrowRight' })
		fireEvent.keyDown(screen.getByRole('group'), { key: 'ArrowRight' })
		expect(shown()).toHaveAttribute('src', expect.stringContaining('cover.webp'))

		fireEvent.keyDown(screen.getByRole('group'), { key: 'ArrowLeft' })
		expect(shown()).toHaveAttribute('src', expect.stringContaining('two.webp'))
		expect(screen.getByText('Reports')).toBeInTheDocument()
	})

	it('opens an image from its thumbnail', async () => {
		render(
			<ProjectGallery project={withImages([{ id: 'g1', url: '/one.webp', altText: 'Stock' }])} />,
		)

		await userEvent.click(screen.getByRole('button', { name: /show image 2 of 2: stock/i }))

		expect(shown()).toHaveAttribute('src', expect.stringContaining('one.webp'))
	})
})
