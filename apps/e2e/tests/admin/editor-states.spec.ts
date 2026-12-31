import { expect, test } from '@playwright/test'
import { CONTENT } from '../../env'
import { prisma } from '../../fixtures/db'
import { signIn } from '../../fixtures/admin'

test.describe('editor states', () => {
	test.afterAll(() => prisma.$disconnect())

	test.beforeEach(async ({ page }) => {
		await signIn(page)
	})

	test('the edit page shows a shimmering skeleton while the project loads', async ({ page }) => {
		const project = await prisma.project.findUniqueOrThrow({
			where: { slug: CONTENT.publishedProject.slug },
		})
		await page.route(`**/projects/${project.id}`, async route => {
			await new Promise(resolve => setTimeout(resolve, 1_500))
			await route.continue()
		})

		await page.goto(`/content/projects/${project.id}`)

		const bar = page.locator('.skeleton').first()
		await expect(bar).toBeVisible()
		const animation = await bar.evaluate(el => getComputedStyle(el, '::after').animationName)
		expect(animation).toBe('skeleton-shimmer')
		await expect(page.getByLabel('Title', { exact: true })).toBeVisible()
	})

	test('closing the tab with unsaved changes triggers the browser prompt', async ({ page }) => {
		await page.goto('/content/projects/new')
		await page.getByLabel('Title', { exact: true }).fill('Unsaved')

		const dialog = page.waitForEvent('dialog')
		await page.close({ runBeforeUnload: true })

		expect((await dialog).type()).toBe('beforeunload')
		await (await dialog).dismiss()
	})

	test('a clean form closes without a prompt', async ({ page }) => {
		await page.goto('/content/projects/new')
		let prompted = false
		page.on('dialog', () => {
			prompted = true
		})

		await page.close({ runBeforeUnload: true })

		expect(prompted).toBe(false)
	})

	test('on a phone the table collapses its search behind one Filters button', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 })
		await page.goto('/content/projects')

		const toggle = page.getByRole('button', { name: 'Filters' })
		await expect(toggle).toBeVisible()
		await expect(page.getByRole('textbox', { name: 'Search' })).toBeHidden()

		await toggle.click()

		await expect(page.getByRole('textbox', { name: 'Search' })).toBeVisible()
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
		)
		expect(overflow).toBe(false)
	})
})
