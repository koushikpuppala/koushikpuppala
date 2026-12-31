import userEvent from '@testing-library/user-event'
import { act, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ServiceFormDialog } from 'components/services/service-form-dialog'
import { SocialFormDialog } from 'components/socials/social-form-dialog'

vi.mock('lib/firebase', () => ({ getIdToken: async () => 'id-token-1' }))

const type = async (label: string | RegExp, text: string) => {
	await userEvent.click(screen.getByLabelText(label))
	await userEvent.paste(text)
}

const addItems = async (placeholder: string, ...items: string[]) => {
	for (const item of items) {
		await type(placeholder, item)
		await userEvent.keyboard('{Enter}')
	}
}

const pick = async (label: string | RegExp, option: string | RegExp) => {
	await userEvent.click(screen.getByRole('button', { name: label }))
	await userEvent.click(await screen.findByRole('option', { name: option }))
}

const save = (label: string) => userEvent.click(screen.getByRole('button', { name: label }))

const setup = () => ({
	onSave: vi.fn(async (_payload: unknown) => undefined),
	onOpenChange: vi.fn(),
})

describe('ServiceFormDialog', () => {
	it('creates a service with its features', async () => {
		const { onSave } = setup()
		render(<ServiceFormDialog open onOpenChange={vi.fn()} service={null} onSave={onSave} />)

		await type('Service Title', 'Frontend')
		await type('Description', 'Interfaces.')
		await addItems('Add feature highlight…', 'React', 'Next.js')
		await pick(/^status/i, /^PUBLISHED/)
		await save('Save Service')

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith(
				expect.objectContaining({
					title: 'Frontend',
					description: 'Interfaces.',
					features: ['React', 'Next.js'],
					isPublished: true,
				}),
			),
		)
	})
})

describe('FormDialog leave guard', () => {
	it('asks on browser Back only once the form has unsaved changes', async () => {
		render(<ServiceFormDialog open onOpenChange={vi.fn()} service={null} onSave={vi.fn()} />)

		act(() => {
			window.dispatchEvent(new PopStateEvent('popstate'))
		})
		expect(screen.queryByText('Discard unsaved changes?')).not.toBeInTheDocument()

		await type('Service Title', 'Frontend')
		act(() => {
			window.dispatchEvent(new PopStateEvent('popstate'))
		})

		expect(await screen.findByText('Discard unsaved changes?')).toBeInTheDocument()
	})
})

describe('SocialFormDialog', () => {
	it('creates a visible channel with a platform and handle', async () => {
		const { onSave } = setup()
		render(<SocialFormDialog open onOpenChange={vi.fn()} social={null} onSave={onSave} />)

		await pick(/platform/i, /linkedin/i)
		await userEvent.clear(screen.getByLabelText('Display Label'))
		await type('Display Label', 'LinkedIn')
		await type('Profile URL', 'https://linkedin.com/in/ada')
		await type(/handle/i, 'ada')
		await pick(/^status/i, /^PUBLISHED/)
		await save('Save Social Link')

		await waitFor(() =>
			expect(onSave).toHaveBeenCalledWith({
				platform: 'LINKEDIN',
				label: 'LinkedIn',
				url: 'https://linkedin.com/in/ada',
				handle: 'ada',
				isVisible: true,
			}),
		)
	})
})
