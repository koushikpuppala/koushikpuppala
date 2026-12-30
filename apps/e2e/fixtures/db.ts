import { PrismaPg } from '@prisma/adapter-pg'
import { AuthProvider, Prisma, PrismaClient, UserRole, UserStatus } from '@repo/prisma'
import { API_URL, AUTH_EMULATOR_HOST, DATABASE_URL, FIREBASE_PROJECT_ID } from '../env'

export const prisma: PrismaClient = new PrismaClient({
	adapter: new PrismaPg({ connectionString: DATABASE_URL }),
})

const EMULATOR = `http://${AUTH_EMULATOR_HOST}`

export const resetAll = async () => {
	const childrenFirst = ['ProjectGallery', 'Resume']
	const models = [
		...childrenFirst,
		...Object.values(Prisma.ModelName).filter(model => !childrenFirst.includes(model)),
	]

	for (const model of models) {
		const name = model.charAt(0).toLowerCase() + model.slice(1)
		await (prisma as unknown as Record<string, { deleteMany: () => Promise<unknown> }>)[
			name
		]?.deleteMany()
	}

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

	await prisma.user.create({
		data: {
			email: account.email,
			role: account.role,
			...(account.status && { status: account.status }),
			firebaseUid: localId,
			firstName: account.role,
			displayName: `E2E ${account.role.toLowerCase()}`,
			provider: AuthProvider.PASSWORD,
		},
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
