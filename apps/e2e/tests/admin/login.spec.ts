import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const THEMES = ['light', 'dark'] as const
const SIZES = [
	{ name: 'desktop', width: 1280, height: 800 },
	{ name: 'phone', width: 390, height: 844 },
] as const

const open = async (page: Page, theme: (typeof THEMES)[number], width = 1280, height = 800) => {
	await page.setViewportSize({ width, height })
	await page.addInitScript(value => localStorage.setItem('kp.admin.theme', value), theme)
	await page.goto('/login')
	await expect(page.getByRole('heading', { level: 1, name: 'Sign in to your desk' })).toBeVisible()
}

const ringOf = (page: Page, name: string) =>
	page.getByRole('button', { name }).evaluate(element => {
		const style = getComputedStyle(element)

		return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) }
	})

for (const theme of THEMES)
	test.describe(`login screen in ${theme}`, () => {
		for (const size of SIZES)
			test(`has no accessibility violations at ${size.width}px`, async ({ page }) => {
				await open(page, theme, size.width, size.height)

				const { violations } = await new AxeBuilder({ page })
					.withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
					.analyze()

				expect(
					violations.map(
						item => `${item.id}: ${item.nodes.map(node => node.target.join(' ')).join(' | ')}`,
					),
				).toEqual([])
			})

		test('shows the brand panel from 960px and hides it below', async ({ page }) => {
			await open(page, theme, 960)
			await expect(page.getByRole('complementary', { name: 'About Folio Desk' })).toBeVisible()

			await page.setViewportSize({ width: 959, height: 800 })
			await expect(page.getByRole('complementary', { name: 'About Folio Desk' })).toBeHidden()
		})

		for (const width of [390, 360])
			test(`does not scroll sideways at ${width}px`, async ({ page }) => {
				await open(page, theme, width, 800)

				const overflow = await page.evaluate(
					() => document.documentElement.scrollWidth - document.documentElement.clientWidth,
				)
				expect(overflow).toBeLessThanOrEqual(0)

				const heights = await page
					.locator('input, button')
					.evaluateAll(items => items.map(item => item.getBoundingClientRect().height))
				for (const height of heights) expect(height).toBeGreaterThanOrEqual(40)
			})

		test('draws a focus ring for Tab but not for a click', async ({ page }) => {
			await open(page, theme)

			await page.getByLabel('Email').click()
			expect(await page.getByLabel('Email').evaluate(el => getComputedStyle(el).outlineStyle)).toBe(
				'none',
			)

			await page.getByLabel('Email').focus()
			await page.keyboard.press('Tab')
			await page.keyboard.press('Tab')
			await page.keyboard.press('Tab')
			await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeFocused()
			expect(await ringOf(page, 'Sign in')).toEqual({ style: 'solid', width: 2 })

			await page.getByRole('button', { name: 'Sign in', exact: true }).click()
			expect((await ringOf(page, 'Sign in')).style).toBe('none')
		})
	})
