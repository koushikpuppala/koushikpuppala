import { expect, test } from '@playwright/test'
import { closeDb, db, found } from '../../fixtures/db'
import { signIn } from '../../fixtures/admin'

const SENDER = 'Inbox Flow Sender'

test.describe('inquiries', () => {
	test.beforeEach(async ({ page }) => {
		await db().Contact.where({ name: SENDER }).deleteAll()
		await db().Contact.create({
			name: SENDER,
			email: 'inbox@e2e.test',
			subject: 'Inbox flow',
			message: 'Hello from the inbox flow test.',
		})
		await signIn(page)
	})

	test.afterAll(async () => {
		await db().Contact.where({ name: SENDER }).deleteAll()
		await closeDb()
	})

	test('opening a message keeps it unread, and its status changes from the reading panel', async ({
		page,
	}) => {
		await page.goto('/messages')
		await page.getByRole('button', { name: `Inspect message from ${SENDER}` }).click()

		const panel = page.getByRole('dialog', { name: 'Inquiry' })
		await expect(panel).toContainText('Hello from the inbox flow test.')
		expect(found(await db().Contact.where({ name: SENDER }).first()).status).toBe('UNREAD')

		await panel.getByRole('button', { name: 'Resolve' }).click()
		await expect(panel.getByRole('button', { name: 'Reopen' })).toBeVisible()
		await expect
			.poll(async () => found(await db().Contact.where({ name: SENDER }).first()).status)
			.toBe('RESOLVED')
	})

	test('delete names the sender', async ({ page }) => {
		await page.goto('/messages')
		await page.getByRole('button', { name: `Delete message from ${SENDER}` }).click()

		const confirm = page.getByRole('alertdialog')
		await expect(confirm).toContainText(`Delete "${SENDER}"?`)
		await confirm.getByRole('button', { name: 'Delete', exact: true }).click()

		await expect(page.getByText(SENDER)).toHaveCount(0)
	})
})
