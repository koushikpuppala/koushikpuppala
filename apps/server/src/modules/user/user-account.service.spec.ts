import type { UserRow } from 'types/server'
import type { AuthenticatedUser } from 'types/auth'
import type { OrmService } from 'database'
import type { LoggerService } from 'common/logger/logger.service'
import type { AuditLogService } from 'modules/audit-log/audit-log.service'

import { UnauthorizedException } from '@nestjs/common'
import { UserRole, UserStatus } from '@repo/prisma'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { UserAccountService } from './user-account.service'

const firebaseUser = {
	firebaseUid: 'uid-1',
	email: 'ada@example.test',
	displayName: 'Ada Lovelace',
	photoUrl: 'https://photos.example/ada.png',
	provider: 'GOOGLE',
	emailVerified: true,
} as AuthenticatedUser

const stored = {
	id: 'user-1',
	firebaseUid: 'uid-1',
	email: 'ada@example.test',
	displayName: 'Ada',
	role: UserRole.EDITOR,
	status: UserStatus.ACTIVE,
} as UserRow

const uniqueViolation = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' })
const sqlUniqueViolation = Object.assign(new Error('duplicate key'), {
	kind: 'sql_query',
	sqlState: '23505',
})

describe('UserAccountService.syncFirebaseUser', () => {
	let first: Mock
	let updateFirst: Mock
	let where: Mock
	let create: Mock
	let audit: { log: Mock }
	let service: UserAccountService

	beforeEach(() => {
		first = vi.fn(async () => null)
		updateFirst = vi.fn(async data => ({ ...stored, ...data }))
		where = vi.fn(() => ({ first, updateFirst }))
		create = vi.fn(async data => ({ id: 'user-new', ...data }))
		const orm = { db: { orm: { public: { User: { where, create } } } } }
		audit = { log: vi.fn(async () => undefined) }
		const logger = {
			warn: vi.fn(),
			timed: vi.fn(
				async (
					_operation: string,
					_context: string,
					_fields: unknown,
					run: () => Promise<unknown>,
					options: {
						result?: (value: unknown) => unknown
						expected?: (error: unknown) => boolean
					} = {},
				) => {
					const value = await run()
					options.result?.(value)
					return value
				},
			),
		}
		service = new UserAccountService(
			orm as unknown as OrmService,
			logger as unknown as LoggerService,
			audit as unknown as AuditLogService,
		)
	})

	it('creates the database user on first sign in with safe defaults and logs the sign in', async () => {
		const result = await service.syncFirebaseUser(
			{
				...firebaseUser,
				displayName: undefined,
				photoUrl: undefined,
				role: undefined,
				status: undefined,
			} as unknown as AuthenticatedUser,
			{ requestId: 'req-1', endpoint: 'POST /api/v1/auth/login' },
		)

		expect(create).toHaveBeenCalledWith(
			expect.objectContaining({
				email: 'ada@example.test',
				role: UserRole.USER,
				status: UserStatus.ACTIVE,
				photoUrl: '',
				displayName: '',
			}),
		)
		expect(audit.log).toHaveBeenCalledWith(
			expect.objectContaining({
				entityId: 'user-new',
				actorName: 'ada@example.test',
				requestId: 'req-1',
			}),
		)
		expect(result.email).toBe('ada@example.test')
	})

	it('keeps the role and name Firebase provides for a new user', async () => {
		await service.syncFirebaseUser({
			...firebaseUser,
			role: UserRole.ADMIN,
			status: UserStatus.ACTIVE,
		})

		expect(create).toHaveBeenCalledWith(
			expect.objectContaining({
				role: UserRole.ADMIN,
				firstName: 'Ada',
				lastName: 'Lovelace',
				displayName: 'Ada Lovelace',
			}),
		)
	})

	it('updates a returning user with the latest name and photo', async () => {
		first.mockResolvedValueOnce(stored)

		await service.syncFirebaseUser(firebaseUser)

		expect(create).not.toHaveBeenCalled()
		expect(where).toHaveBeenCalledWith({ id: 'user-1' })
		expect(updateFirst).toHaveBeenCalledWith(
			expect.objectContaining({
				displayName: 'Ada Lovelace',
				firstName: 'Ada',
				lastName: 'Lovelace',
				photoUrl: 'https://photos.example/ada.png',
			}),
		)
	})

	it.each([UserStatus.INACTIVE, UserStatus.SUSPENDED])(
		'refuses a %s account at sign in and writes nothing',
		async status => {
			first.mockResolvedValueOnce({ ...stored, status })

			await expect(service.syncFirebaseUser(firebaseUser)).rejects.toThrow(
				new UnauthorizedException('Your account is inactive.'),
			)

			expect(updateFirst).not.toHaveBeenCalled()
			expect(create).not.toHaveBeenCalled()
			expect(audit.log).not.toHaveBeenCalled()
		},
	)

	it('refuses an account that became inactive while a parallel first request created it', async () => {
		create.mockRejectedValueOnce(uniqueViolation)
		first
			.mockResolvedValueOnce(null)
			.mockResolvedValueOnce({ ...stored, status: UserStatus.SUSPENDED })

		await expect(service.syncFirebaseUser(firebaseUser)).rejects.toBeInstanceOf(
			UnauthorizedException,
		)

		expect(updateFirst).not.toHaveBeenCalled()
		expect(audit.log).not.toHaveBeenCalled()
	})

	it('leaves the stored name and photo alone when Firebase has none', async () => {
		first.mockResolvedValueOnce(stored)

		await service.syncFirebaseUser({
			...firebaseUser,
			displayName: '  ',
			photoUrl: undefined,
		} as unknown as AuthenticatedUser)

		const [data] = updateFirst.mock.calls[0] as [Record<string, unknown>]
		expect(data).not.toHaveProperty('displayName')
		expect(data).not.toHaveProperty('photoUrl')
	})

	it('updates instead when a parallel first request already created the user', async () => {
		create.mockRejectedValueOnce(uniqueViolation)
		first.mockResolvedValueOnce(null).mockResolvedValueOnce(stored)

		await service.syncFirebaseUser(firebaseUser)

		expect(where).toHaveBeenCalledWith({ id: 'user-1' })
		expect(updateFirst).toHaveBeenCalled()
	})

	it('updates instead when the Prisma 8 client reports the unique violation', async () => {
		create.mockRejectedValueOnce(sqlUniqueViolation)
		first.mockResolvedValueOnce(null).mockResolvedValueOnce(stored)

		await service.syncFirebaseUser(firebaseUser)

		expect(where).toHaveBeenCalledWith({ id: 'user-1' })
		expect(updateFirst).toHaveBeenCalled()
	})

	it('rethrows the conflict when the other row cannot be found', async () => {
		create.mockRejectedValueOnce(uniqueViolation)

		await expect(service.syncFirebaseUser(firebaseUser)).rejects.toBe(uniqueViolation)
	})

	it('rethrows any other database error', async () => {
		const failure = new Error('database down')
		create.mockRejectedValueOnce(failure)

		await expect(service.syncFirebaseUser(firebaseUser)).rejects.toBe(failure)
		expect(updateFirst).not.toHaveBeenCalled()
	})
})
