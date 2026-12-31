import { expect, test } from '@playwright/test'
import { CONTENT } from '../../env'
import { prisma } from '../../fixtures/db'
import { signIn } from '../../fixtures/admin'

test.describe('experience and education pages', () => {
	test.afterAll(() => prisma.$disconnect())

	test.beforeEach(async ({ page }) => {
		await signIn(page)
	})

	test('experience opens newest first and a role is created, published and deleted by name', async ({
		page,
	}) => {
		await page.goto('/content/experience')
		await expect(page).toHaveURL(/sortBy=dates/)
		await expect(page).toHaveURL(/order=desc/)

		await page.getByRole('button', { name: 'Add Experience' }).first().click()
		await expect(page).toHaveURL(/\/content\/experience\/new$/)

		await page.getByRole('button', { name: 'Create experience' }).click()
		await expect(page.getByText('Enter the role title.')).toBeVisible()
		await expect(page.getByLabel('Role Title')).toBeFocused()

		await page.getByLabel('Role Title').fill('Flow Test Engineer')
		await page.getByLabel('Organization', { exact: true }).fill('Flow Test Co')
		await page.getByRole('button', { name: /Start Date/ }).click()
		await page.locator('.rdrDay:not(.rdrDayPassive)').first().click()
		await page.getByRole('button', { name: 'Create experience' }).click()

		await expect(page).toHaveURL(/\/content\/experience(\?|$)/)
		await expect(
			page.getByRole('status').filter({ hasText: 'Created "Flow Test Engineer"' }),
		).toBeVisible()

		const row = page.getByRole('row').filter({ hasText: 'Flow Test Engineer' })
		await row.getByRole('switch').click()
		await expect(row.getByText('PUBLISHED')).toBeVisible()

		await row.getByRole('button', { name: 'Delete Flow Test Engineer' }).click()
		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText('Delete "Flow Test Engineer"?')
		await confirm.getByRole('button', { name: 'Cancel' }).click()
		await expect(row).toBeVisible()

		await row.getByRole('button', { name: 'Delete Flow Test Engineer' }).click()
		await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click()
		await expect(row).toHaveCount(0)
	})

	test('an experience entry opens on its own page and an unsaved change asks before leaving', async ({
		page,
	}) => {
		await page.goto('/content/experience')
		await page.getByRole('button', { name: `Edit ${CONTENT.experience.title}` }).click()
		await expect(page).toHaveURL(/\/content\/experience\/[^/]+$/)

		await page.getByLabel('Location').fill('Somewhere else')
		await page.getByRole('link', { name: 'Education' }).first().click()

		await expect(page.getByRole('alertdialog')).toContainText('Discard unsaved changes?')
		await page.getByRole('button', { name: 'Keep editing' }).click()
		await expect(page.getByLabel('Location')).toHaveValue('Somewhere else')
	})

	test('reopening a saved record still asks before leaving with unsaved changes', async ({ page }) => {
		await page.goto('/content/experience')

		const edit = page.getByRole('button', { name: `Edit ${CONTENT.experience.title}` })
		const location = page.getByLabel('Location')

		await edit.click()
		await location.fill('Saved first')
		await page.getByRole('button', { name: 'Save changes' }).click()
		await expect(page).toHaveURL(/\/content\/experience(\?|$)/)

		await edit.click()
		await expect(location).toHaveValue('Saved first')
		await location.fill('Changed again')
		await page.getByRole('link', { name: 'Education' }).first().click()

		await expect(page.getByRole('alertdialog')).toContainText('Discard unsaved changes?')
	})

	test('education lists newest first and opens its page', async ({ page }) => {
		await page.goto('/content/education')
		await expect(page).toHaveURL(/sortBy=dates/)

		await page.getByRole('button', { name: `Edit ${CONTENT.education.degree}` }).click()
		await expect(page).toHaveURL(/\/content\/education\/[^/]+$/)
		await expect(page.getByRole('textbox', { name: 'Degree', exact: true })).toHaveValue(CONTENT.education.degree)

		await page.goto('/content/education/does-not-exist')
		await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
	})
})
