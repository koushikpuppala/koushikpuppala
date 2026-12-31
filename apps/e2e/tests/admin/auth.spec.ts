import { expect, test } from '@playwright/test'
import { API_URL, USERS } from '../../env'
import { fillCredentials, noticeOf, sessionId, sessionToken, signIn } from '../../fixtures/admin'

test.describe('studio sign in', () => {
	test('an editor signs in and reaches the studio', async ({ page }) => {
		await signIn(page, USERS.editor)

		await expect(page.getByRole('link', { name: 'Projects & Work' })).toBeVisible()
	})

	test('a plain USER account is refused with the no access notice', async ({ page }) => {
		await page.goto('/login')
		await fillCredentials(page, USERS.user.email, USERS.user.password)
		await page.getByRole('button', { name: 'Sign in', exact: true }).click()

		const notice = noticeOf(page)
		await expect(notice).toContainText('Your account does not have access to Folio Desk.')
		await expect(notice).toContainText('Ask the site owner to give you a role.')
		await expect(page).toHaveURL(/\/login/)
	})

	test('an inactive account is refused at sign in and stays on the login page', async ({
		page,
	}) => {
		await page.goto('/login')
		await fillCredentials(page, USERS.inactive.email, USERS.inactive.password)
		await page.getByRole('button', { name: 'Sign in', exact: true }).click()

		await expect(noticeOf(page)).toHaveText(
			'Your account is inactive. Ask the site owner to activate it.',
		)
		await expect(page).toHaveURL(/\/login/)
		await expect(page.getByRole('link', { name: 'Projects & Work' })).toHaveCount(0)
	})

	test('a wrong password shows the refused notice and keeps the typed email', async ({ page }) => {
		await page.goto('/login')
		await fillCredentials(page, USERS.editor.email, 'wrong-password')
		await page.getByRole('button', { name: 'Sign in', exact: true }).click()

		await expect(noticeOf(page)).toHaveText('Incorrect email or password.')
		await expect(page.getByLabel('Email')).toHaveValue(USERS.editor.email)
		await expect(page.getByLabel('Password', { exact: true })).toBeFocused()
	})

	test('an unknown email reads the same as a wrong password', async ({ page }) => {
		await page.goto('/login')
		await fillCredentials(page, 'nobody@e2e.test', 'password123')
		await page.getByRole('button', { name: 'Sign in', exact: true }).click()

		await expect(noticeOf(page)).toHaveText('Incorrect email or password.')
	})

	test('an empty submit shows both field messages and sends nothing', async ({ page }) => {
		await page.goto('/login')
		await page.getByRole('button', { name: 'Sign in', exact: true }).click()

		await expect(page.getByText('Enter a valid email address.')).toBeVisible()
		await expect(page.getByText('Enter your password.')).toBeVisible()
		await expect(page.getByLabel('Email')).toBeFocused()
	})

	test('signed out visitors are sent to the login page', async ({ page }) => {
		await page.goto('/content/projects')

		await expect(page).toHaveURL(/\/login/)
	})

	test('signing in returns to the page that was asked for', async ({ page }) => {
		await page.goto('/content/projects')
		await expect(page).toHaveURL(/\/login\?next=/)

		await fillCredentials(page, USERS.editor.email, USERS.editor.password)
		await page.getByRole('button', { name: 'Sign in', exact: true }).click()

		await expect(page).toHaveURL(/\/content\/projects/)
	})

	test('an ended session lands on login with the ended notice and returns to the page', async ({
		page,
	}) => {
		await signIn(page, USERS.editor)
		await page.goto('/content/projects')
		await expect(page).toHaveURL(/\/content\/projects/)

		const ended = await fetch(`${API_URL}/api/v1/auth/logout`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${await sessionToken(page)}`,
				'X-Session-Id': await sessionId(page),
			},
		})
		expect(ended.ok).toBe(true)

		await page.evaluate(() => window.dispatchEvent(new Event('focus')))

		await expect(page).toHaveURL(/\/login\?next=%2Fcontent%2Fprojects/)
		const notice = page.getByRole('status').filter({ hasText: 'You were signed out.' })
		await expect(notice).toContainText('Session has been revoked or expired.')
		await expect(notice).toContainText('Sign in again to go back to the page you were on.')

		await fillCredentials(page, USERS.editor.email, USERS.editor.password)
		await page.getByRole('button', { name: 'Sign in', exact: true }).click()
		await expect(page).toHaveURL(/\/content\/projects/)
	})

	test('an explicit sign out shows no notice', async ({ page }) => {
		await signIn(page, USERS.editor)
		await page.getByRole('button', { name: /E2E editor/ }).click()
		await page.getByRole('button', { name: 'Sign Out' }).click()

		await expect(page).toHaveURL(/\/login/)
		await expect(
			page.getByRole('heading', { level: 1, name: 'Sign in to your desk' }),
		).toBeVisible()
		await expect(page.getByRole('status').filter({ hasText: 'You were signed out.' })).toHaveCount(
			0,
		)
		await expect(noticeOf(page)).toHaveCount(0)
	})

	test('signing out and signing in again at once is never refused', async ({ page }) => {
		await signIn(page, USERS.editor)

		for (let round = 0; round < 3; round++) {
			await page.getByRole('button', { name: /E2E editor/ }).click()
			await page.getByRole('button', { name: 'Sign Out' }).click()
			await expect(page).toHaveURL(/\/login/)

			await fillCredentials(page, USERS.editor.email, USERS.editor.password)
			await page.getByRole('button', { name: 'Sign in', exact: true }).click()

			await expect(page).not.toHaveURL(/\/login/)
			await expect(page.getByRole('link', { name: 'Projects & Work' })).toBeVisible()
			await expect(
				page.getByRole('status').filter({ hasText: 'You were signed out.' }),
			).toHaveCount(0)
		}
	})
})
