import { expect, test } from '@playwright/test'
import { signIn } from '../../fixtures/admin'

test.describe('skills and social dialogs', () => {
	test.beforeEach(async ({ page }) => {
		await signIn(page)
	})

	test('a skill is created in a dialog, published from its row and deleted by name', async ({
		page,
	}) => {
		await page.goto('/content/services')
		await page.getByRole('button', { name: 'Add Service' }).first().click()

		const dialog = page.getByRole('dialog')
		await dialog.getByRole('button', { name: 'Save Service' }).click()
		await expect(dialog.getByText('Enter a service title.')).toBeVisible()
		await expect(dialog.getByLabel('Service Title')).toBeFocused()

		await dialog.getByLabel('Service Title').fill('Dialog Flow Service')
		await dialog.getByLabel('Description').fill('Built by the end to end suite.')
		await dialog.getByRole('button', { name: 'Cancel' }).click()
		await expect(page.getByRole('alertdialog')).toContainText('Discard unsaved changes?')
		await page.getByRole('button', { name: 'Keep editing' }).click()
		await expect(dialog.getByLabel('Service Title')).toHaveValue('Dialog Flow Service')

		await dialog.getByRole('button', { name: 'Save Service' }).click()
		await expect(
			page.getByRole('status').filter({ hasText: 'Created "Dialog Flow Service"' }),
		).toBeVisible()
		await expect(dialog).toBeHidden()

		const row = page.getByRole('row').filter({ hasText: 'Dialog Flow Service' })
		await row.getByRole('switch').click()
		await expect(row.getByText('PUBLISHED')).toBeVisible()

		await row.getByRole('button', { name: 'Delete Dialog Flow Service' }).click()
		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText('Delete "Dialog Flow Service"?')
		await confirm.getByRole('button', { name: 'Delete', exact: true }).click()
		await expect(row).toHaveCount(0)
	})

	test('a social channel opens in a dialog and shows its errors under the fields', async ({
		page,
	}) => {
		await page.goto('/content/social')
		await page.getByRole('button', { name: 'Add Channel' }).first().click()

		const dialog = page.getByRole('dialog')
		await dialog.getByLabel('Display Label').fill('')
		await dialog.getByRole('button', { name: 'Save Social Link' }).click()

		await expect(dialog.getByText('Enter a display label.')).toBeVisible()
		await expect(dialog.getByText('Enter the profile URL.')).toBeVisible()
		await expect(dialog.getByLabel('Display Label')).toBeFocused()
	})
})
