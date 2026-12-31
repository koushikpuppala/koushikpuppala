import { expect, test } from '@playwright/test'
import { CONTENT, USERS } from '../../env'
import { prisma } from '../../fixtures/db'
import { signIn, rowAction } from '../../fixtures/admin'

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

test('an admin cannot demote their own account, and the studio says why', async ({ page }) => {
	await signIn(page, USERS.admin)
	await page.goto('/users')

	await page.getByRole('button', { name: `Actions for ${USERS.admin.email}` }).click()
	await expect(page.getByRole('menuitem', { name: /^Delete\./ })).toBeDisabled()
	await page.getByRole('menuitem', { name: 'Edit' }).click()

	const dialog = page.getByRole('dialog')
	await expect(dialog).toContainText('You cannot change the role or state of your own account')
	await expect(dialog.getByRole('button', { name: 'Edit user role' })).toBeDisabled()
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
