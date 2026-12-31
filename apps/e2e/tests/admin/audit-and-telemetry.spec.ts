import { expect, test } from '@playwright/test'
import { USERS } from '../../env'
import { signIn } from '../../fixtures/admin'

test.beforeEach(async ({ page }) => {
	await signIn(page, USERS.admin)
})

test('audit logs are read only and open an entry in a side panel', async ({ page }) => {
	await page.goto('/audit-logs')
	await expect(page.getByRole('heading', { name: /audit/i }).first()).toBeVisible()

	await expect(page.getByRole('button', { name: /^(delete|edit|add|create)/i })).toHaveCount(0)

	await page
		.getByRole('button', { name: /payload|details/i })
		.first()
		.click()
	await expect(page.getByRole('dialog', { name: 'Audit log entry' })).toBeVisible()
})

test('telemetry opens on a problems section', async ({ page }) => {
	await page.goto('/api-metrics')

	const problems = page.getByRole('region', { name: 'Problems' })
	await expect(problems).toBeVisible()
	await expect(problems).toContainText(/All clear|is slow|errors are high/)
})
