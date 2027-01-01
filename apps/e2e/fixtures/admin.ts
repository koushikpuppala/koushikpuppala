import { expect, type Locator, type Page } from '@playwright/test'
import { USERS } from '../env'

// Next's route announcer is also a role=alert and gets text after a client side navigation, so it is left out.
export const noticeOf = (page: Page) => page.locator('[role=alert]:not(#__next-route-announcer__)')

// The studio keeps the Firebase ID token in IndexedDB, which is where a test finds it to end that session.
// Firebase briefly writes a `__sak` probe entry next to it, which sorts first, so the token entry is picked by its key.
export const sessionToken = (page: Page) =>
	page.evaluate(
		() =>
			new Promise<string>((resolve, reject) => {
				const open = indexedDB.open('firebaseLocalStorageDb')
				open.onerror = () => reject(open.error)
				open.onsuccess = () => {
					const all = open.result
						.transaction('firebaseLocalStorage')
						.objectStore('firebaseLocalStorage')
						.getAll()
					all.onerror = () => reject(all.error)
					all.onsuccess = () => {
						const entry = all.result.find(({ fbase_key }) =>
							String(fbase_key).startsWith('firebase:authUser:'),
						)
						if (entry) resolve(entry.value.stsTokenManager.accessToken)
						else reject(new Error('No signed in Firebase user in IndexedDB'))
					}
				}
			}),
	)

// The studio keeps its session id in the `folio_session` cookie, which is where a test finds it to end that session.
export const sessionId = async (page: Page) => {
	const cookie = (await page.context().cookies()).find(({ name }) => name === 'folio_session')

	if (!cookie) throw new Error('No folio_session cookie in the browser')

	return cookie.value
}

export const fillCredentials = async (page: Page, email: string, password: string) => {
	await page.getByLabel('Email').fill(email)
	await page.getByLabel('Password', { exact: true }).fill(password)
}

export const signIn = async (
	page: Page,
	account: (typeof USERS)[keyof typeof USERS] = USERS.editor,
) => {
	await page.goto('/login')
	await fillCredentials(page, account.email, account.password)
	await page.getByRole('button', { name: 'Sign in', exact: true }).click()

	await expect(page).not.toHaveURL(/\/login/)
}

// Table rows keep Edit and Delete in a three dot menu: open it for the row, then pick the action.
export const rowAction = async (
	page: Page,
	label: string,
	action: 'Edit' | 'Delete',
	row?: Locator,
) => {
	await (row ?? page).getByRole('button', { name: `Actions for ${label}` }).click()
	await page.getByRole('menuitem', { name: action }).click()
}
