import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { SingletonEditor } from 'components/cms/singleton-editor'

describe('SingletonEditor', () => {
	it('shows the page skeleton while the record loads', () => {
		render(
			<SingletonEditor
				title='Home Page'
				loading
				onSave={vi.fn()}
				skeleton={<div data-testid='home-skeleton' />}>
				<p>Form fields</p>
			</SingletonEditor>,
		)

		expect(screen.getByRole('status')).toHaveTextContent('Loading Home Page')
		expect(screen.getByTestId('home-skeleton')).toBeInTheDocument()
		expect(screen.queryByText('Form fields')).not.toBeInTheDocument()
	})

	it('shows the form once loaded', () => {
		render(
			<SingletonEditor title='Home Page' onSave={vi.fn()}>
				<p>Form fields</p>
			</SingletonEditor>,
		)

		expect(screen.queryByRole('status')).not.toBeInTheDocument()
		expect(screen.getByText('Form fields')).toBeInTheDocument()
	})
})

describe('SingletonEditor save bar', () => {
	it('stays hidden until something changes, then shows when it was last saved', () => {
		const { rerender } = render(
			<SingletonEditor title='Home Page' onSave={vi.fn()} onDiscard={vi.fn()}>
				<p>Form fields</p>
			</SingletonEditor>,
		)

		expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument()

		rerender(
			<SingletonEditor
				title='Home Page'
				isDirty
				updatedAt='2026-12-30T10:15:00.000Z'
				onSave={vi.fn()}
				onDiscard={vi.fn()}>
				<p>Form fields</p>
			</SingletonEditor>,
		)

		expect(screen.getByRole('button', { name: 'Save changes' })).toBeEnabled()
		expect(screen.getByRole('button', { name: 'Discard' })).toBeEnabled()
		expect(screen.getByRole('status')).toHaveTextContent(/Last saved Dec 30, 2026/)
	})
})
