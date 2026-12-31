import { expect, test } from '@playwright/test'
import { CONTENT } from '../../env'
import { prisma } from '../../fixtures/db'
import { signIn } from '../../fixtures/admin'

test.describe('singleton editors and settings', () => {
	test.afterAll(() => prisma.$disconnect())

	test.beforeEach(async ({ page }) => {
		await signIn(page)
	})

	test('the home editor shows its save bar only when something changed and Discard restores', async ({
		page,
	}) => {
		await page.goto('/content/home')
		const title = page.getByLabel('Hero title')
		await expect(title).toHaveValue(CONTENT.homeTitle)
		await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0)

		await title.fill(`${CONTENT.homeTitle} edited`)
		await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible()
		await expect(page.getByRole('status').filter({ hasText: 'Unsaved changes' })).toContainText(
			'Last saved',
		)

		await page.getByRole('button', { name: 'Discard' }).click()
		await expect(title).toHaveValue(CONTENT.homeTitle)
		await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0)
	})

	test('leaving a changed editor asks first', async ({ page }) => {
		await page.goto('/content/about')
		await page.getByLabel('Heading Title').fill('Changed heading')

		await page.getByRole('link', { name: 'Home' }).first().click()

		await expect(page.getByRole('alertdialog')).toContainText('Discard unsaved changes?')
		await page.getByRole('button', { name: 'Keep editing' }).click()
		await expect(page.getByLabel('Heading Title')).toHaveValue('Changed heading')
	})

	test('settings creates a route on first save and asks before switching with changes', async ({
		page,
	}) => {
		await prisma.metadata.deleteMany({ where: { key: '/services' } })
		await page.goto('/settings')

		const pick = async (name: RegExp) => {
			await page.getByRole('button', { name: 'Page to edit' }).click()
			await page.getByRole('option', { name }).click()
		}

		await pick(/^Services/)
		await page.getByLabel('Title', { exact: true }).fill('Services | E2E')
		await page.getByLabel('Description', { exact: true }).fill('What the e2e suite offers.')

		await pick(/^About/)
		await expect(page.getByRole('alertdialog')).toContainText('Discard unsaved changes?')
		await page.getByRole('button', { name: 'Keep editing' }).click()
		await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Services | E2E')

		await page.getByRole('button', { name: 'Save changes' }).click()
		await expect(
			page.getByRole('status').filter({ hasText: 'Saved settings for /services.' }),
		).toBeVisible()

		const row = await prisma.metadata.findFirstOrThrow({ where: { key: '/services' } })
		expect(row).toMatchObject({ type: 'PAGE', title: 'Services | E2E' })

		await prisma.metadata.deleteMany({ where: { key: '/services' } })
	})
})
