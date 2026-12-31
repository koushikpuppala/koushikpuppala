import { expect, test, type Page } from '@playwright/test'
import { prisma } from '../../fixtures/db'
import { signIn } from '../../fixtures/admin'

const EDITOR_PATH = /\/content\/projects\/[^/]+$/
const LIST_PATH = /\/content\/projects$/
const CREATED_SLUG = 'leave-guard-created'

const openRoundTrip = async (page: Page) => {
	await page.goto('/content/projects')
	await page
		.getByRole('row')
		.filter({ hasText: 'Round Trip Project' })
		.getByRole('button', { name: /^Edit / })
		.click()
	await expect(page).toHaveURL(EDITOR_PATH)
	await expect(page.getByLabel('Title', { exact: true })).not.toHaveValue('')
}

const openPalette = async (page: Page) => {
	await page.keyboard.press('Control+K')
	await expect(page.getByRole('dialog', { name: 'Command palette' })).toBeVisible()
}

test.describe('leaving a changed form', () => {
	test.afterAll(async () => {
		await prisma.project.deleteMany({ where: { slug: CREATED_SLUG } })
		await prisma.$disconnect()
	})

	test.beforeEach(async ({ page }) => {
		await signIn(page)
	})

	test('the command palette asks before leaving, and goes once the changes are discarded', async ({
		page,
	}) => {
		await openRoundTrip(page)
		await page.getByLabel('Title', { exact: true }).fill('Changed through the palette')

		await openPalette(page)
		await page.getByRole('button', { name: /^Dashboard/ }).click()

		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText('Discard unsaved changes?')
		await confirm.getByRole('button', { name: 'Keep editing' }).click()
		await expect(page).toHaveURL(EDITOR_PATH)
		await expect(page.getByLabel('Title', { exact: true })).toHaveValue(
			'Changed through the palette',
		)

		await openPalette(page)
		await page.getByRole('button', { name: /^Dashboard/ }).click()
		await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click()
		await expect(page).toHaveURL(/\/$/)
	})

	test('Sign out from a changed form asks first and signs out only when confirmed', async ({
		page,
	}) => {
		await openRoundTrip(page)
		await page.getByLabel('Title', { exact: true }).fill('Changed before signing out')

		await page.getByRole('button', { name: /E2E editor/ }).click()
		await page.getByRole('button', { name: 'Sign Out' }).click()

		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText('Discard unsaved changes?')
		await confirm.getByRole('button', { name: 'Keep editing' }).click()
		await expect(page).toHaveURL(EDITOR_PATH)

		await page.getByRole('button', { name: /E2E editor/ }).click()
		await page.getByRole('button', { name: 'Sign Out' }).click()
		await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click()
		await expect(page).toHaveURL(/\/login/)
	})

	test('browser Back asks, keeps the form on Keep editing and leaves cleanly once confirmed', async ({
		page,
	}) => {
		await openRoundTrip(page)
		await page.getByLabel('Title', { exact: true }).fill('Changed before Back')

		await page.goBack()
		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText('Discard unsaved changes?')
		await confirm.getByRole('button', { name: 'Keep editing' }).click()
		await expect(page).toHaveURL(EDITOR_PATH)
		await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Changed before Back')

		await page.goBack()
		await page.getByRole('alertdialog').getByRole('button', { name: 'Discard changes' }).click()
		await expect(page).toHaveURL(LIST_PATH)

		await page.goBack()
		await expect(page).not.toHaveURL(EDITOR_PATH)
	})

	test('a form that is changed back to what it was leaves with one press of Back', async ({
		page,
	}) => {
		await openRoundTrip(page)

		const title = page.getByLabel('Title', { exact: true })
		const original = await title.inputValue()

		await title.fill('Briefly changed')
		await title.fill(original)

		await page.goBack()
		await expect(page).toHaveURL(LIST_PATH)
		await expect(page.getByRole('alertdialog')).toHaveCount(0)
	})

	test('after creating a project, Back from the list does not reopen the form', async ({
		page,
	}) => {
		await page.goto('/content/projects')
		await page.getByRole('button', { name: 'New Project' }).click()
		await expect(page).toHaveURL(/\/content\/projects\/new$/)

		await page.getByLabel('Title', { exact: true }).fill('Leave guard created')
		await page.getByLabel('Slug').fill(CREATED_SLUG)
		await page.getByRole('button', { name: 'Create project' }).click()
		await expect(page).toHaveURL(LIST_PATH)

		await page.goBack()
		await expect(page).not.toHaveURL(EDITOR_PATH)
	})

	test('after saving an edit, Back from the list does not reopen the editor', async ({ page }) => {
		await openRoundTrip(page)

		const title = page.getByLabel('Title', { exact: true })
		const original = await title.inputValue()

		await title.fill(`${original} `)
		await title.fill(`${original}!`)
		await page.getByRole('button', { name: 'Save changes' }).click()
		await expect(page).toHaveURL(LIST_PATH)

		await page.goBack()
		await expect(page).not.toHaveURL(EDITOR_PATH)

		await prisma.project.updateMany({ where: { title: `${original}!` }, data: { title: original } })
	})
})
