import { expect, test } from '@playwright/test'
import { CLIENT_URL, CONTENT } from '../../env'
import { prisma } from '../../fixtures/db'
import { signIn } from '../../fixtures/admin'

test.describe('projects in the studio', () => {
	test.afterAll(() => prisma.$disconnect())

	test.beforeEach(async ({ page }) => {
		await signIn(page)
		await page.goto('/content/projects')
	})

	test('editing only the title keeps the rest, and the public site updates right away', async ({
		page,
		browser,
	}) => {
		const row = page.getByRole('row').filter({ hasText: 'Round Trip Project' })
		await row.getByRole('button', { name: /^Edit / }).click()

		await expect(page).toHaveURL(/\/content\/projects\/[^/]+$/)
		await page.getByLabel('Title', { exact: true }).fill('Round Trip Project (edited)')
		await page.getByRole('button', { name: 'Save changes' }).click()
		await expect(page).toHaveURL(/\/content\/projects$/)
		await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()

		const saved = await prisma.project.findUniqueOrThrow({ where: { slug: 'round-trip' } })
		expect(saved).toMatchObject({
			title: 'Round Trip Project (edited)',
			isPublished: true,
			tags: ['fintech', 'e2e'],
		})

		const visitor = await browser.newPage()
		await expect(async () => {
			await visitor.goto(`${CLIENT_URL}/projects/round-trip`)
			await expect(
				visitor.getByRole('heading', { name: 'Round Trip Project (edited)' }),
			).toBeVisible({
				timeout: 2_000,
			})
		}).toPass({ timeout: 20_000 })
		await visitor.close()
	})

	test('a save error is shown on the page, which keeps every value', async ({ page }) => {
		await page.getByRole('button', { name: 'New Project' }).click()
		await expect(page).toHaveURL(/\/content\/projects\/new$/)

		await page.getByLabel('Title', { exact: true }).fill('Duplicate')
		await page.getByLabel('Slug').fill(CONTENT.publishedProject.slug)
		await page.getByRole('button', { name: 'Create project' }).click()

		await expect(page.getByRole('alert').first()).toContainText('already exists')
		await expect(page).toHaveURL(/\/content\/projects\/new$/)
		await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Duplicate')
	})

	test('leaving a changed form asks first, and an unknown id says not found', async ({ page }) => {
		await page.getByRole('button', { name: 'New Project' }).click()
		await page.getByLabel('Title', { exact: true }).fill('Unsaved')
		await page.getByRole('button', { name: 'Cancel' }).click()

		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText('Discard unsaved changes?')
		await confirm.getByRole('button', { name: 'Keep editing' }).click()
		await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Unsaved')

		await page.goto('/content/projects/does-not-exist')
		await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
	})
})
