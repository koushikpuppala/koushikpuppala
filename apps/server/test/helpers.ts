import type { INestApplication } from '@nestjs/common'

import Redis from 'ioredis'
import request from 'supertest'
import { vi } from 'vitest'
import { TEST_ENV } from './env'
import { Test } from '@nestjs/testing'
import { AppModule } from '../src/app.module'
import { configureApp } from '../src/bootstrap'
import { OrmService } from 'database'
import { S3Service } from 'common/storage/s3.service'
import type { SendEmailOptions } from 'types/server'
import { SesService } from 'common/mail/ses.service'
import { AuthProvider, UserRole, UserStatus, all, contract } from '@repo/prisma'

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

export type TestDb = OrmService['db']['orm']['public']

export type TestApp = {
	app: INestApplication
	db: TestDb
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
		db: app.get(OrmService).db.orm.public,
		http: () => request(app.getHttpServer()),
	}

	return booted
}

// Rows that point at others go first, so the foreign keys never block a delete.
const clearTables = async (db: TestDb) => {
	await db.ProjectGallery.where(all()).deleteAll()
	await db.Project.where(all()).deleteAll()
	await db.Resume.where(all()).deleteAll()
	await db.Home.where(all()).deleteAll()
	await db.About.where(all()).deleteAll()
	await db.Education.where(all()).deleteAll()
	await db.Experience.where(all()).deleteAll()
	await db.Service.where(all()).deleteAll()
	await db.Skill.where(all()).deleteAll()
	await db.Media.where(all()).deleteAll()
	await db.Session.where(all()).deleteAll()
	await db.AuditLog.where(all()).deleteAll()
	await db.User.where(all()).deleteAll()
	await db.AclRule.where(all()).deleteAll()
	await db.ApiMetric.where(all()).deleteAll()
	await db.Contact.where(all()).deleteAll()
	await db.Metadata.where(all()).deleteAll()
	await db.Social.where(all()).deleteAll()
}

// A model added to the schema but not cleared above would leak rows between tests.
const CLEARED_MODELS = 18

export const resetState = async (db: TestDb) => {
	const modelCount = Object.keys(contract.domain.namespaces.public.models).length

	if (modelCount !== CLEARED_MODELS)
		throw new Error(`clearTables covers ${CLEARED_MODELS} models, the contract has ${modelCount}`)

	await clearTables(db)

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

// A row a test just created must exist, so a missing one fails the test at once.
export const found = <T>(row: T | null): T => {
	if (row === null) throw new Error('Expected the row to exist')

	return row
}

export const createUser = async (
	db: TestDb,
	role: UserRole,
	status: UserStatus = UserStatus.ACTIVE,
	{ verified = true } = {},
) => {
	counter += 1
	const email = `${role.toLowerCase()}${counter}@example.test`

	const account = await createFirebaseAccount(email, { verified })
	const { token, localId, refreshToken } = account

	const user = await db.User.create({
		email,
		role,
		status,
		firebaseUid: localId,
		firstName: role,
		displayName: `${role} user`,
		provider: AuthProvider.PASSWORD,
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
