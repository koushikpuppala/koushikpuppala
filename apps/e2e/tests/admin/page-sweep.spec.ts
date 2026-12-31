import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { USERS } from '../../env'
import { signIn } from '../../fixtures/admin'

const THEMES = ['light', 'dark'] as const

const PAGES = [
	'/',
	'/content/home',
	'/content/about',
	'/content/projects',
	'/content/projects/new',
	'/content/experience',
	'/content/experience/new',
	'/content/education',
	'/content/education/new',
	'/content/services',
	'/content/social',
	'/content/resume',
	'/media',
	'/messages',
	'/audit-logs',
	'/api-metrics',
	'/users',
	'/access-rules',
	'/settings',
]

for (const theme of THEMES) {
	test.describe(`every page (${theme})`, () => {
		test.beforeEach(async ({ page }) => {
			await signIn(page, USERS.admin)
			await page.addInitScript(value => localStorage.setItem('kp.admin.theme', value), theme)
		})

		for (const path of PAGES) {
			test(`${path} has no axe violations and fits a phone`, async ({ page }) => {
				await page.setViewportSize({ width: 390, height: 844 })
				await page.goto(path)
				await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
				await page.waitForLoadState('networkidle')
				await expect(page).toHaveTitle(/.+/)
				await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)

				const results = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
					.analyze()
				expect(results.violations).toEqual([])

				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
				)
				expect(overflow).toBeLessThanOrEqual(0)
			})
		}
	})
}

test('the table pager fits inside a phone screen', async ({ page }) => {
	await signIn(page, USERS.admin)
	await page.setViewportSize({ width: 390, height: 844 })
	await page.goto('/content/experience')

	const next = page.getByRole('button', { name: 'Next' })
	await expect(next).toBeVisible()

	const box = await next.boundingBox()
	expect(box ? box.x + box.width : Infinity).toBeLessThanOrEqual(390)
})
