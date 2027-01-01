import { AuthProvider, UserRole, UserStatus, all, openDatabase } from '@repo/prisma'
import { API_URL, AUTH_EMULATOR_HOST, DATABASE_URL, FIREBASE_PROJECT_ID } from '../env'

let open: ReturnType<typeof openDatabase> | undefined

// The client opens on first use and closes on demand, so a spec file can close it and the next one
// in the same worker still works.
export const db = () => {
	open ??= openDatabase(DATABASE_URL)

	return open.db
}

export const closeDb = async () => {
	const current = open
	open = undefined

	await current?.close()
}

export const found = <T>(row: T | null): T => {
	if (row === null) throw new Error('Expected the row to exist')

	return row
}

const EMULATOR = `http://${AUTH_EMULATOR_HOST}`

// Rows that point at others go first, so the foreign keys never block a delete.
export const resetAll = async () => {
	const tables = db()

	await tables.ProjectGallery.where(all()).deleteAll()
	await tables.Project.where(all()).deleteAll()
	await tables.Resume.where(all()).deleteAll()
	await tables.Home.where(all()).deleteAll()
	await tables.About.where(all()).deleteAll()
	await tables.Education.where(all()).deleteAll()
	await tables.Experience.where(all()).deleteAll()
	await tables.Service.where(all()).deleteAll()
	await tables.Skill.where(all()).deleteAll()
	await tables.Media.where(all()).deleteAll()
	await tables.Session.where(all()).deleteAll()
	await tables.AuditLog.where(all()).deleteAll()
	await tables.User.where(all()).deleteAll()
	await tables.AclRule.where(all()).deleteAll()
	await tables.ApiMetric.where(all()).deleteAll()
	await tables.Contact.where(all()).deleteAll()
	await tables.Metadata.where(all()).deleteAll()
	await tables.Social.where(all()).deleteAll()

	await fetch(`${EMULATOR}/emulator/v1/projects/${FIREBASE_PROJECT_ID}/accounts`, {
		method: 'DELETE',
	})
}

export const createAccount = async (account: {
	email: string
	password: string
	role: UserRole
	status?: UserStatus
}) => {
	const response = await fetch(
		`${EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=e2e`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				email: account.email,
				password: account.password,
				returnSecureToken: true,
			}),
		},
	)

	if (!response.ok) throw new Error(`Emulator sign up failed: ${await response.text()}`)

	const { localId } = (await response.json()) as { localId: string }

	// The API refuses unverified addresses, and only a token issued afterwards carries the claim.
	const verified = await fetch(
		`${EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/accounts:update`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
			body: JSON.stringify({ localId, emailVerified: true }),
		},
	)

	if (!verified.ok) throw new Error(`Emulator verification failed: ${await verified.text()}`)

	const signedIn = await fetch(
		`${EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=e2e`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				email: account.email,
				password: account.password,
				returnSecureToken: true,
			}),
		},
	)

	if (!signedIn.ok) throw new Error(`Emulator sign in failed: ${await signedIn.text()}`)

	const { idToken } = (await signedIn.json()) as { idToken: string }

	await db().User.create({
		email: account.email,
		role: account.role,
		...(account.status && { status: account.status }),
		firebaseUid: localId,
		firstName: account.role,
		displayName: `E2E ${account.role.toLowerCase()}`,
		provider: AuthProvider.PASSWORD,
	})

	return idToken
}

export const apiAs = (token: string) => {
	let sessionId: string | undefined

	// Starts a session through the real login route the first time, as the studio does.
	const authHeaders = async () => {
		if (!sessionId) {
			const login = await fetch(`${API_URL}/api/v1/auth/login`, {
				method: 'POST',
				headers: { Authorization: `Bearer ${token}` },
			})

			if (!login.ok) throw new Error(`POST /api/v1/auth/login failed (${login.status})`)

			sessionId = ((await login.json()) as { result: { sessionId: string } }).result.sessionId
		}

		return { Authorization: `Bearer ${token}`, 'X-Session-Id': sessionId }
	}

	const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
		const response = await fetch(`${API_URL}${path}`, {
			method,
			headers: { ...(await authHeaders()), 'Content-Type': 'application/json' },
			body: body === undefined ? undefined : JSON.stringify(body),
		})

		const json = (await response.json().catch(() => ({}))) as { result?: T; message?: string }

		if (!response.ok)
			throw new Error(`${method} ${path} failed (${response.status}): ${json.message}`)

		return json.result as T
	}

	return {
		post: <T>(path: string, body: unknown) => call<T>('POST', path, body),
		patch: <T>(path: string, body: unknown) => call<T>('PATCH', path, body),
	}
}

export { UserRole, UserStatus }
