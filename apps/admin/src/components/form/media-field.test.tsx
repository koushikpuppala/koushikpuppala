import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { MediaField } from './media-field'

const props = { label: 'Cover', alt: 'Cover image', buttonLabel: 'Pick', onPick: vi.fn() }

describe('MediaField', () => {
	it('keeps the placeholder icon and hides the image when the file fails to load', () => {
		const { container } = render(<MediaField {...props} url='/missing-cover.png' />)
		const image = screen.getByRole('img', { name: 'Cover image' })

		fireEvent.error(image)

		expect(image).toHaveStyle({ display: 'none' })
		expect(container.querySelector('svg')).toBeInTheDocument()
	})

	it('shows only the placeholder when there is no url', () => {
		const { container } = render(<MediaField {...props} url={null} />)

		expect(screen.queryByRole('img')).not.toBeInTheDocument()
		expect(container.querySelector('svg')).toBeInTheDocument()
	})
})
