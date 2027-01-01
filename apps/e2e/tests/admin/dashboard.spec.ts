import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { signIn } from '../../fixtures/admin'

const THEMES = ['light', 'dark'] as const

for (const theme of THEMES) {
	test.describe(`dashboard (${theme})`, () => {
		test.beforeEach(async ({ page }) => {
			await signIn(page)
			await page.addInitScript(value => localStorage.setItem('kp.admin.theme', value), theme)
			await page.goto('/')
		})

		test('shows the greeting, tiles, activity and cards and has no axe violations', async ({
			page,
		}) => {
			await expect(
				page.getByRole('heading', { level: 1, name: /^Good (morning|afternoon|evening|night), / }),
			).toBeVisible()
			await expect(page.getByRole('region', { name: 'Studio at a glance' })).toBeVisible()
			await expect(page.getByRole('heading', { name: 'Activity' })).toBeVisible()
			await expect(page.getByText("Couldn't load activity")).toHaveCount(0)
			await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible()
			await expect(page.getByRole('heading', { name: 'To finish' })).toBeVisible()
			await expect(page.getByRole('heading', { name: 'Content freshness' })).toBeVisible()
			await expect(page.getByRole('heading', { name: 'System infrastructure' })).toBeVisible()
			await expect(page.getByText('Checking…')).toHaveCount(0)
			await expect(page.getByRole('link', { name: /Secret Project/ })).toHaveAttribute(
				'href',
				/\/content\/projects\?edit=/,
			)
			await expect(page.getByText(/^Requests, 24h/)).toBeVisible()
			await expect(page.getByText(/^Couldn't load (messages|the list|content dates)/)).toHaveCount(
				0,
			)

			const results = await new AxeBuilder({ page })
				.withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
				.analyze()

			expect(results.violations).toEqual([])
		})

		test('uses one column without horizontal scroll on a phone', async ({ page }) => {
			await page.setViewportSize({ width: 360, height: 800 })
			await page.goto('/')
			await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible()

			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
			)

			expect(overflow).toBeLessThanOrEqual(0)
		})
	})
}
