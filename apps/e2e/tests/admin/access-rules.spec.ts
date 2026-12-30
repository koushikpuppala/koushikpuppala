import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { USERS } from '../../env'
import { signIn } from '../../fixtures/admin'

// An address no test browser uses, so the rule never affects another spec.
const BLOCKED_ADDRESS = '203.0.113.77'

test('an admin adds, sees and removes an access rule', async ({ page }) => {
	await signIn(page, USERS.admin)
	await page.goto('/access-rules')

	await expect(page.getByRole('heading', { name: 'Access Rules' })).toBeVisible()

	await page.getByRole('button', { name: 'Add Rule' }).first().click()

	const dialog = page.getByRole('dialog')
	await dialog.getByLabel('Value').fill(BLOCKED_ADDRESS)
	await dialog.getByLabel('Note (Optional)').fill('e2e rule')
	await dialog.getByRole('button', { name: 'Save Rule' }).click()
	await expect(dialog).toBeHidden()

	const row = page.getByRole('row').filter({ hasText: BLOCKED_ADDRESS })
	await expect(row).toContainText('BLOCK')
	await expect(row).toContainText('Enabled')

	const results = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
		.analyze()
	expect(results.violations).toEqual([])

	await row.getByRole('switch', { name: `Disable ${BLOCKED_ADDRESS}` }).click()
	await expect(row).toContainText('Disabled')

	await row.getByRole('button', { name: `Delete ${BLOCKED_ADDRESS}` }).click()
	await page
		.getByRole('alertdialog')
		.getByRole('button', { name: /^Delete$/ })
		.click()
	await expect(row).toHaveCount(0)
})

test('an admin cannot save a rule that would block their own address', async ({ page }) => {
	await signIn(page, USERS.admin)
	await page.goto('/access-rules')

	await page.getByRole('button', { name: 'Add Rule' }).first().click()

	const dialog = page.getByRole('dialog')
	await dialog.getByLabel('Value').fill('127.0.0.1')
	await dialog.getByRole('button', { name: 'Save Rule' }).click()

	await expect(dialog.getByRole('alert')).toContainText(/block your own address/i)
	await expect(dialog).toBeVisible()
})

test('an editor is refused the access rules', async ({ page }) => {
	await signIn(page)
	await page.goto('/access-rules')

	await expect(page.getByText(/do not have permission/i)).toBeVisible()
})
