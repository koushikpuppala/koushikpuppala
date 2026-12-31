import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AccessRuleFormDialog } from 'components/access-rules/access-rule-form-dialog'

const renderDialog = (onSave: () => Promise<void>) => {
	const onOpenChange = vi.fn()

	render(<AccessRuleFormDialog open onOpenChange={onOpenChange} rule={null} onSave={onSave} />)

	return { onOpenChange }
}

const fillAndSave = async () => {
	await userEvent.click(screen.getByLabelText('Value'))
	await userEvent.paste('203.0.113.9')
	await userEvent.click(screen.getByRole('button', { name: 'Save Rule' }))
}

describe('AccessRuleFormDialog', () => {
	it('closes after a successful save and sends only API fields', async () => {
		const onSave = vi.fn().mockResolvedValue(undefined)
		const { onOpenChange } = renderDialog(onSave)

		await fillAndSave()

		expect(onSave).toHaveBeenCalledWith({
			type: 'IP',
			value: '203.0.113.9',
			action: 'BLOCK',
			pathPattern: null,
			priority: 0,
			exceptIps: [],
			enabled: true,
			note: null,
		})
		expect(onOpenChange).toHaveBeenCalledWith(false)
	})

	it('adds an exception and sends the optional fields it was given', async () => {
		const onSave = vi.fn().mockResolvedValue(undefined)
		renderDialog(onSave)

		await userEvent.click(screen.getByLabelText('Value'))
		await userEvent.paste('203.0.113.0/24')
		await userEvent.click(screen.getByLabelText('Only for paths (Optional)'))
		await userEvent.paste('/api/v1/contacts*')
		await userEvent.click(screen.getByPlaceholderText('198.51.100.7'))
		await userEvent.paste('203.0.113.50')
		await userEvent.keyboard('{Enter}')
		await userEvent.click(screen.getByRole('button', { name: 'Save Rule' }))

		expect(onSave).toHaveBeenCalledWith(
			expect.objectContaining({
				pathPattern: '/api/v1/contacts*',
				exceptIps: ['203.0.113.50'],
			}),
		)
	})

	it('stays open and shows the error when the server refuses the rule', async () => {
		const { onOpenChange } = renderDialog(
			vi.fn().mockRejectedValue(new Error('Value must be a valid IPv4 or IPv6 address.')),
		)

		await fillAndSave()

		expect(onOpenChange).not.toHaveBeenCalled()
		expect(screen.getByRole('alert')).toHaveTextContent('Value must be a valid IPv4')
		expect(screen.getByLabelText('Value')).toHaveValue('203.0.113.9')
	})
})
