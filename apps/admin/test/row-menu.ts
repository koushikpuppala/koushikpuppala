import userEvent from '@testing-library/user-event'
import { screen, within } from '@testing-library/react'

// Rows keep Edit and Delete in a menu, so a test opens the menu for the row first.
export const chooseRowAction = async (
	scope: HTMLElement | null,
	label: string,
	action: 'Edit' | 'Delete',
) => {
	const root = scope ? within(scope) : screen

	await userEvent.click(root.getByRole('button', { name: `Actions for ${label}` }))
	await userEvent.click(await screen.findByRole('menuitem', { name: new RegExp(`^${action}`) }))
}
