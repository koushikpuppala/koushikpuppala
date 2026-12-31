import userEvent from '@testing-library/user-event'
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { OpenGraphCard } from 'components/settings/open-graph-card'

vi.mock('next/image', () => ({
	default: ({ src, alt }: { src: string; alt: string }) => <img src={src} alt={alt} />,
}))

const props = (ogImage: string, fromLibrary: boolean) =>
	({
		form: { ogImage },
		setField: vi.fn(),
		onPick: vi.fn(),
		fromLibrary,
	}) as unknown as Parameters<typeof OpenGraphCard>[0]

describe('OpenGraphCard social image', () => {
	it('offers the media library when no image is set', () => {
		render(<OpenGraphCard {...props('', false)} />)

		expect(screen.getByRole('button', { name: 'Choose from media library' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
	})

	it('lets a library image be changed or removed', async () => {
		const p = props('https://cdn.test/og.png', true)

		render(<OpenGraphCard {...p} />)

		expect(screen.queryByTestId('og-readonly')).not.toBeInTheDocument()
		await userEvent.click(screen.getByRole('button', { name: 'Change image' }))
		expect(p.onPick).toHaveBeenCalledTimes(1)

		await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
		expect(p.setField).toHaveBeenCalledWith('ogImage', '')
	})

	it('shows an image from outside the library as read only text with a Replace button', async () => {
		const p = props('https://elsewhere.test/img.png', false)

		render(<OpenGraphCard {...p} />)

		expect(screen.getByTestId('og-readonly')).toHaveTextContent('https://elsewhere.test/img.png')
		expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

		await userEvent.click(screen.getByRole('button', { name: 'Replace' }))
		expect(p.onPick).toHaveBeenCalledTimes(1)
	})
})
