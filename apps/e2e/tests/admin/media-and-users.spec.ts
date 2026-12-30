import { expect, test } from '@playwright/test'
import { CONTENT, USERS } from '../../env'
import { prisma } from '../../fixtures/db'
import { signIn } from '../../fixtures/admin'

test('deleting media that a project uses is refused with the reason', async ({ page }) => {
	await signIn(page)
	await page.goto('/media')

	const card = page.locator('.group').filter({ hasText: CONTENT.thumbnailMediaName })
	await card.hover()
	await card.getByTitle('Delete asset').click()

	const dialog = page.getByRole('alertdialog')
	await dialog.getByRole('button', { name: 'Delete', exact: true }).click()

	await expect(dialog.getByRole('alert')).toContainText('still in use')
	await expect(dialog).toBeVisible()
})

test('an admin cannot demote their own account', async ({ page }) => {
	await signIn(page, USERS.admin)
	await page.goto('/users')

	await page.getByRole('button', { name: `Edit ${USERS.admin.email}` }).click()

	const dialog = page.getByRole('dialog')
	await dialog.getByRole('button', { name: 'Edit user role' }).click()
	await page.getByRole('option', { name: /^EDITOR/ }).click()
	await dialog.getByRole('button', { name: 'Save Permissions' }).click()

	await expect(dialog.getByRole('alert')).toContainText(/cannot demote their own/i)
	await expect(dialog).toBeVisible()
})

test('a file opens in a side panel where it is renamed and given alt text', async ({ page }) => {
	await signIn(page)
	await page.goto('/media')

	await page.getByRole('button', { name: `Open details for ${CONTENT.thumbnailMediaName}` }).click()
	const panel = page.getByRole('dialog', { name: 'Media details' })
	await expect(panel.getByLabel('File name')).toHaveValue(CONTENT.thumbnailMediaName)

	await panel.getByLabel('Alt text').fill('Cover for the e2e project')
	await panel.getByRole('button', { name: 'Save changes' }).click()
	await expect(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible()
	await expect(panel).toBeHidden()

	const saved = await prisma.media.findFirstOrThrow({
		where: { originalName: CONTENT.thumbnailMediaName },
	})
	expect(saved.altText).toBe('Cover for the e2e project')
	await prisma.$disconnect()
})
