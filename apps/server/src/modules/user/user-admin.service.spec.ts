import type { UserRow } from 'types/server'
import type { OrmService } from 'database'
import type { LoggerService } from 'common/logger/logger.service'
import type { FirebaseService } from 'firebase/firebase.service'
import type { AuditLogService } from 'modules/audit-log/audit-log.service'

import { UserRole, UserStatus } from '@repo/prisma'
import { BadRequestException } from '@nestjs/common'
import { UserAdminService } from './user-admin.service'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'

const admin = {
	id: 'admin-1',
	firebaseUid: 'uid-1',
	email: 'admin@example.test',
	role: UserRole.ADMIN,
	status: UserStatus.ACTIVE,
} as UserRow

describe('UserAdminService.adminUpdate', () => {
	let users: { first: Mock; count: Mock; updateFirst: Mock; where: Mock }
	let firebase: { updateUser: Mock }
	let service: UserAdminService

	beforeEach(() => {
		// One stub stands for every step of the query chain, and the answers stay in three mocks.
		const chain = {
			first: vi.fn(async () => admin),
			count: vi.fn(async () => 1),
			updateFirst: vi.fn(async (data: Partial<UserRow>) => ({ ...admin, ...data })),
			where: vi.fn(() => chain),
			aggregate: vi.fn(async () => ({ count: await chain.count() })),
		}
		users = chain
		const orm = { db: { orm: { public: { User: chain, Session: chain } } } }
		firebase = { updateUser: vi.fn(async () => undefined) }
		service = new UserAdminService(
			orm as unknown as OrmService,
			{ info: vi.fn() } as unknown as LoggerService,
			firebase as unknown as FirebaseService,
			{ log: vi.fn() } as unknown as AuditLogService,
		)
	})

	it('stops an admin from deactivating their own account', async () => {
		await expect(
			service.adminUpdate(admin.id, { status: UserStatus.INACTIVE }, undefined, admin.id),
		).rejects.toThrow('Administrators cannot deactivate their own account')
		expect(users.updateFirst).not.toHaveBeenCalled()
	})

	it.each([
		['demoting', { role: UserRole.EDITOR }],
		['deactivating', { status: UserStatus.SUSPENDED }],
	])('refuses %s the last active administrator', async (_, dto) => {
		users.count.mockResolvedValueOnce(0)

		await expect(service.adminUpdate(admin.id, dto, undefined, 'another-id')).rejects.toThrow(
			new BadRequestException(
				'Cannot demote or deactivate the last remaining active administrator',
			),
		)
		expect(users.where).toHaveBeenCalledWith({ role: UserRole.ADMIN, status: UserStatus.ACTIVE })
		expect(users.updateFirst).not.toHaveBeenCalled()
	})

	it('demotes an administrator when another active one remains', async () => {
		await expect(
			service.adminUpdate(admin.id, { role: UserRole.EDITOR }, undefined, 'another-id'),
		).resolves.toMatchObject({ message: 'User updated successfully.' })
		expect(users.where).toHaveBeenCalledWith({ id: admin.id })
		expect(users.updateFirst).toHaveBeenCalledWith({ role: UserRole.EDITOR })
	})

	it('does not count admins for a change that keeps the role and status', async () => {
		await service.adminUpdate(admin.id, { fullName: 'New Name' }, undefined, admin.id)
		expect(users.count).not.toHaveBeenCalled()
	})
})
