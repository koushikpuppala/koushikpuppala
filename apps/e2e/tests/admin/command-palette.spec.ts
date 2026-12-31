import { expect, test, type Page } from '@playwright/test'
import { CONTENT, USERS } from '../../env'
import { signIn } from '../../fixtures/admin'

const RULE_VALUE = '198.51.100.77'

const openPalette = async (page: Page) => {
	await page.keyboard.press('Control+K')
	const palette = page.getByRole('dialog', { name: 'Command palette' })
	await expect(palette).toBeVisible()
	await expect(palette.getByLabel('Search commands')).toBeFocused()

	return palette
}

test.describe('the command palette searches every record', () => {
	test.beforeEach(async ({ page }) => {
		await signIn(page, USERS.admin)
	})

	test('finds a project, opens its view on Enter and offers Edit and Delete', async ({ page }) => {
		const palette = await openPalette(page)
		const input = palette.getByLabel('Search commands')
		await input.fill('payments')

		await expect(palette.getByText(CONTENT.publishedProject.title, { exact: true })).toBeVisible()
		await expect(palette.getByRole('button', { name: /^View / })).toHaveCount(0)
		await expect(
			palette.getByRole('button', { name: `Delete ${CONTENT.publishedProject.title}` }),
		).toBeVisible()

		await input.press('Enter')
		await expect(page).toHaveURL(/\/view\/projects\/[^/]+$/)
		await expect(page.getByRole('heading', { name: CONTENT.publishedProject.title })).toBeVisible()
	})

	test('Edit on a result opens the editor', async ({ page }) => {
		const palette = await openPalette(page)
		await palette.getByLabel('Search commands').fill('payments')
		await palette.getByRole('button', { name: `Edit ${CONTENT.publishedProject.title}` }).click()

		await expect(page).toHaveURL(/\/content\/projects\/[^/]+$/)
		await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
			CONTENT.publishedProject.title,
		)
	})

	test('arrow keys keep the selected row inside the list', async ({ page }) => {
		const palette = await openPalette(page)
		const input = palette.getByLabel('Search commands')

		for (let step = 0; step < 14; step += 1) await input.press('ArrowDown')

		const selected = palette.locator('[data-selected="true"]')
		const list = selected.locator('xpath=..')
		const [row, box] = await Promise.all([selected.boundingBox(), list.boundingBox()])

		expect(row && box && row.y >= box.y - 1 && row.y + row.height <= box.y + box.height + 1).toBe(
			true,
		)
	})

	test('creates, finds and deletes an access rule from the palette', async ({ page }) => {
		const palette = await openPalette(page)
		await palette.getByLabel('Search commands').fill('new access')
		await palette.getByLabel('Search commands').press('Enter')

		await expect(page).toHaveURL(/\/access-rules$/)
		await page.getByLabel('Value').fill(RULE_VALUE)
		await page.getByRole('button', { name: 'Save Rule' }).click()
		await expect(page.getByRole('dialog', { name: /rule/i })).toBeHidden()

		const found = await openPalette(page)
		await found.getByLabel('Search commands').fill(RULE_VALUE)
		await found.getByRole('button', { name: `Delete ${RULE_VALUE}` }).click()

		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText(RULE_VALUE)
		await confirm.getByRole('button', { name: 'Delete' }).click()
		await expect(confirm).toBeHidden()
		await expect(page.getByRole('row').filter({ hasText: RULE_VALUE })).toHaveCount(0)

		const again = await openPalette(page)
		await again.getByLabel('Search commands').fill(RULE_VALUE)
		await expect(again.getByText(/nothing found/i)).toBeVisible()
	})
})
