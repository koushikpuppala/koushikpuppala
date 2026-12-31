import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { StudioBoot } from 'components/shell/studio-boot'

const steps = () => within(screen.getByRole('list')).getAllByRole('listitem')

describe('StudioBoot', () => {
	it('shows the status card with its heading and line', () => {
		render(<StudioBoot stage='session' />)

		const status = screen.getByRole('status')
		expect(within(status).getByRole('heading', { name: 'Checking your access' })).toBeInTheDocument()
		expect(within(status).getByText('This only takes a moment.')).toBeInTheDocument()
		expect(steps().map(step => step.textContent)).toEqual([
			'Session found, in progress',
			'Checking your access, waiting',
			'Opening Folio Desk, waiting',
		])
	})

	it('marks the session as found while access is checked', () => {
		render(<StudioBoot stage='access' />)

		expect(steps().map(step => step.textContent)).toEqual([
			'Session found, done',
			'Checking your access, in progress',
			'Opening Folio Desk, waiting',
		])
		expect(steps()[1]).toHaveAttribute('aria-current', 'step')
	})

	it('opens Folio Desk once access is confirmed', () => {
		render(<StudioBoot stage='ready' />)

		expect(steps().map(step => step.textContent)).toEqual([
			'Session found, done',
			'Checking your access, done',
			'Opening Folio Desk, in progress',
		])
	})

	it('shows no card without a saved session', () => {
		render(<StudioBoot stage='signed-out' />)

		expect(screen.queryByRole('status')).not.toBeInTheDocument()
		expect(screen.queryByText('Checking your access')).not.toBeInTheDocument()
	})
})
