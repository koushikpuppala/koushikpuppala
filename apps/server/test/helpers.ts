import type { INestApplication } from '@nestjs/common'

import Redis from 'ioredis'
import request from 'supertest'
import { vi } from 'vitest'
import { TEST_ENV } from './env'
import { Test } from '@nestjs/testing'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { DatabaseService } from 'database'
import { S3Service } from 'common/storage/s3.service'
import type { SendEmailOptions } from 'types/server'
import { SesService } from 'common/mail/ses.service'
import { AuthProvider, Prisma, UserRole, UserStatus } from '@repo/prisma'

const EMULATOR = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`
const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID

export const isRevalidateRequest = (input: unknown): boolean => {
	const url = input instanceof Request ? input.url : String(input)

	return URL.canParse(url) && new URL(url).host === new URL(TEST_ENV.REVALIDATE_URL).host
}

export const createFakeS3 = () => ({
	upload: vi.fn(),
	exists: vi.fn(async () => true),
	stat: vi.fn(async () => null),
	delete: vi.fn(async () => undefined),
	getSignedUrl: vi.fn(async (key: string) => `https://signed.test/${key}`),
	getPresignedUploadUrl: vi.fn(async (key: string) => `https://upload.test/${key}`),
})

export const createFakeSes = () => ({
	send: vi.fn(async (_options: SendEmailOptions) => undefined),
})

export type TestApp = {
	app: INestApplication
	prisma: DatabaseService
	s3: ReturnType<typeof createFakeS3>
	ses: ReturnType<typeof createFakeSes>
	http: () => ReturnType<typeof request>
}

// The app a spec booted, so a helper can sign in through its real login route.
let booted: TestApp | undefined

export const bootApp = async (): Promise<TestApp> => {
	const s3 = createFakeS3()
	const ses = createFakeSes()

	const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
		.overrideProvider(S3Service)
		.useValue(s3)
		.overrideProvider(SesService)
		.useValue(ses)
		.compile()

	const app = moduleRef.createNestApplication({ rawBody: true, logger: false })
	configureApp(app)
	await app.init()

	booted = {
		app,
		s3,
		ses,
		prisma: app.get(DatabaseService),
		http: () => request(app.getHttpServer()),
	}

	return booted
}

const lowerFirst = (value: string) => value.charAt(0).toLowerCase() + value.slice(1)

export const resetState = async (prisma: DatabaseService) => {
	const childrenFirst = ['ProjectGallery', 'Resume']
	const models = [
		...childrenFirst,
		...Object.values(Prisma.ModelName).filter(model => !childrenFirst.includes(model)),
	]

	for (const model of models) {
		const delegate = (prisma as unknown as Record<string, { deleteMany: () => Promise<unknown> }>)[
			lowerFirst(model)
		]
		await delegate?.deleteMany()
	}

	await fetch(`${EMULATOR}/emulator/v1/projects/${PROJECT}/accounts`, { method: 'DELETE' })

	const redis = new Redis({ host: TEST_ENV.REDIS_HOST, port: Number(process.env.REDIS_PORT) })
	await redis.flushdb()
	redis.disconnect()
}

let counter = 0

const PASSWORD = 'password123'

const emulator = async <T>(path: string, body: unknown, headers: Record<string, string> = {}) => {
	const response = await fetch(`${EMULATOR}/identitytoolkit.googleapis.com/v1/${path}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', ...headers },
		body: JSON.stringify(body),
	})

	if (!response.ok) throw new Error(`Emulator ${path} failed: ${await response.text()}`)

	return (await response.json()) as T
}

type SignedIn = { idToken: string; localId: string; refreshToken: string }

export const authHeaders = (idToken: string, sessionId?: string) => ({
	Authorization: `Bearer ${idToken}`,
	...(sessionId && { 'X-Session-Id': sessionId }),
})

const session = ({ idToken, localId, refreshToken }: SignedIn, sessionId?: string) => ({
	token: idToken,
	localId,
	refreshToken,
	sessionId,
	auth: authHeaders(idToken, sessionId),
})

const signInToFirebase = (email: string) =>
	emulator<SignedIn>('accounts:signInWithPassword?key=test', {
		email,
		password: PASSWORD,
		returnSecureToken: true,
	})

// Starts a session the way the studio does, through the login route, and returns its id.
export const startSession = async (idToken: string): Promise<string> => {
	if (!booted) throw new Error('Call bootApp() before signing in')

	const response = await booted
		.http()
		.post('/api/v1/auth/login')
		.set(authHeaders(idToken))
		.expect(201)

	return response.body.result.sessionId as string
}

export const signIn = async (email: string) => {
	const signedIn = await signInToFirebase(email)

	return session(signedIn, await startSession(signedIn.idToken))
}

export const createFirebaseAccount = async (email: string, { verified = true } = {}) => {
	const created = await emulator<SignedIn>('accounts:signUp?key=test', {
		email,
		password: PASSWORD,
		returnSecureToken: true,
	})

	if (!verified) return session(created)

	await emulator(
		`projects/${PROJECT}/accounts:update`,
		{ localId: created.localId, emailVerified: true },
		{ Authorization: 'Bearer owner' },
	)

	// Only a token issued after the change carries the verified claim.
	return session(await signInToFirebase(email))
}

export const createUser = async (
	prisma: DatabaseService,
	role: UserRole,
	status: UserStatus = UserStatus.ACTIVE,
	{ verified = true } = {},
) => {
	counter += 1
	const email = `${role.toLowerCase()}${counter}@example.test`

	const account = await createFirebaseAccount(email, { verified })
	const { token, localId, refreshToken } = account

	const user = await prisma.user.create({
		data: {
			email,
			role,
			status,
			firebaseUid: localId,
			firstName: role,
			displayName: `${role} user`,
			provider: AuthProvider.PASSWORD,
		},
	})

	// An account that cannot sign in (switched off, or an unverified email) gets no session, so tests
	// can still send its token to the login route and see it refused.
	const signsIn = status === UserStatus.ACTIVE && verified
	const sessionId = signsIn ? await startSession(token) : undefined

	return { user, token, refreshToken, sessionId, auth: authHeaders(token, sessionId) }
}

export const refreshIdToken = async (refreshToken: string): Promise<string | null> => {
	const response = await fetch(`${EMULATOR}/securetoken.googleapis.com/v1/token?key=test`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken }),
	})

	if (!response.ok) return null

	return ((await response.json()) as { id_token: string }).id_token
}
