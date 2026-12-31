import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { CONTENT, USERS } from '../../env'
import { rowAction, signIn } from '../../fixtures/admin'

const RULE_VALUE = '198.51.100.88'

test.describe('view pages', () => {
	test.beforeEach(async ({ page }) => {
		await signIn(page, USERS.admin)
	})

	test('clicking a project row opens its read only view, with Edit and Delete', async ({
		page,
	}) => {
		await page.goto('/content/projects')
		await page
			.getByRole('row')
			.filter({ hasText: CONTENT.publishedProject.title })
			.getByText(CONTENT.publishedProject.title)
			.first()
			.click()

		await expect(page).toHaveURL(/\/view\/projects\/[^/]+$/)
		await expect(page.getByRole('heading', { name: CONTENT.publishedProject.title })).toBeVisible()
		await expect(page.getByText(CONTENT.publishedProject.slug, { exact: true })).toBeVisible()
		await expect(page.getByRole('textbox')).toHaveCount(0)

		const results = await new AxeBuilder({ page })
			.withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
			.analyze()
		expect(results.violations).toEqual([])

		await page.getByRole('link', { name: 'Edit' }).click()
		await expect(page).toHaveURL(/\/content\/projects\/[^/]+$/)
		await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
			CONTENT.publishedProject.title,
		)
	})

	test('the row menu opens Edit without opening the view', async ({ page }) => {
		await page.goto('/content/projects')
		await rowAction(page, CONTENT.publishedProject.title, 'Edit')

		await expect(page).toHaveURL(/\/content\/projects\/[^/]+$/)
		await expect(page).not.toHaveURL(/\/view\//)
	})

	test('a user row opens the user view', async ({ page }) => {
		await page.goto('/users')
		await page
			.getByRole('row')
			.filter({ hasText: USERS.editor.email })
			.getByText(USERS.editor.email)
			.first()
			.click()

		await expect(page).toHaveURL(/\/view\/users\/[^/]+$/)
		await expect(page.getByText(USERS.editor.email, { exact: true }).first()).toBeVisible()
		await expect(page.locator('dd').getByText('EDITOR', { exact: true })).toBeVisible()
	})

	test('an unknown record says it does not exist', async ({ page }) => {
		await page.goto('/view/projects/00000000-0000-4000-8000-000000000000')

		await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
		await page.goto('/view/nothing/1')
		await expect(page.getByText('could not be found', { exact: false })).toBeVisible()
	})

	test('deleting from the view page asks first, then returns to the list', async ({ page }) => {
		await page.goto('/access-rules?new=1')
		const dialog = page.getByRole('dialog')
		await dialog.getByLabel('Value').fill(RULE_VALUE)
		await dialog.getByRole('button', { name: 'Save Rule' }).click()
		await expect(dialog).toBeHidden()

		await page.getByRole('row').filter({ hasText: RULE_VALUE }).getByText(RULE_VALUE).click()
		await expect(page).toHaveURL(/\/view\/access-rules\/[^/]+$/)

		await page.getByRole('button', { name: 'Delete', exact: true }).click()
		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText(RULE_VALUE)
		await confirm.getByRole('button', { name: 'Delete', exact: true }).click()

		await expect(page).toHaveURL(/\/access-rules$/)
		await expect(page.getByRole('row').filter({ hasText: RULE_VALUE })).toHaveCount(0)
	})
})
