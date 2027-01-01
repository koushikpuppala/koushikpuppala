import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StudioBoot } from 'components/shell/studio-boot'

describe('StudioBoot', () => {
	it('looks for the saved session first', () => {
		render(<StudioBoot stage='session' />)

		expect(screen.getByRole('status')).toHaveTextContent('Looking for your session')
		expect(screen.getByRole('heading', { name: 'Looking for your session' })).toBeInTheDocument()
		expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()
		expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
	})

	it('checks access once the session is found', () => {
		render(<StudioBoot stage='access' />)

		expect(screen.getByRole('heading', { name: 'Checking your access' })).toBeInTheDocument()
		expect(screen.getByText('Step 2 of 3')).toBeInTheDocument()
		expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60')
	})

	it('opens Folio Desk once access is confirmed', () => {
		render(<StudioBoot stage='ready' />)

		expect(screen.getByRole('heading', { name: 'Opening Folio Desk' })).toBeInTheDocument()
		expect(screen.getByText('Step 3 of 3')).toBeInTheDocument()
		expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '90')
	})

	it('shows no status or progress without a saved session', () => {
		render(<StudioBoot stage='signed-out' />)

		expect(screen.queryByRole('status')).not.toBeInTheDocument()
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
	})
})
