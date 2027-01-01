import type { DecodedIdToken } from 'firebase-admin/auth'

import { describe, expect, it, vi } from 'vitest'
import { SessionService } from './session.service'
import { CacheService } from 'redis/cache.service'

const decoded = (overrides: Partial<DecodedIdToken> = {}) =>
	({
		uid: 'firebase-uid',
		auth_time: Math.floor(Date.now() / 1000) - 5,
		exp: Math.floor(Date.now() / 1000) + 3600,
		...overrides,
	}) as DecodedIdToken

const build = ({ redisDown = false } = {}) => {
	const store = new Map<string, { value: string; ttl?: number }>()

	const redis = {
		get: vi.fn(async (key: string) => {
			if (redisDown) throw new Error('down')

			return store.get(key)?.value ?? null
		}),
		set: vi.fn(async (key: string, value: string, ttl?: number) => {
			if (redisDown) throw new Error('down')

			store.set(key, { value, ttl })

			return 'OK'
		}),
		setIfAbsent: vi.fn(async (key: string, value: string, ttl: number) => {
			if (redisDown) throw new Error('down')

			if (!store.has(key)) store.set(key, { value, ttl })

			return 'OK'
		}),
	}

	const rows = new Map<string, Record<string, unknown>>()

	const prisma = {
		session: {
			create: vi.fn(async (data: Record<string, unknown>) => {
				const hashes = [...rows.values()].map(row => row.tokenHash)

				if (hashes.includes(data.tokenHash)) throw new Error('unique violation')

				const row = { revoked: false, ...data }
				rows.set(data.id as string, row)

				return row
			}),
			update: vi.fn(async ({ where, data }: { where: { id: string }; data: object }) => {
				rows.set(where.id, { ...rows.get(where.id), ...data })
			}),
			updateMany: vi.fn(async ({ where, data }: { where: { id: string }; data: object }) => {
				rows.set(where.id, { ...rows.get(where.id), ...data })
			}),
		},
	}

	const lookup = (id: string) => {
		const chain = {
			select: () => chain,
			include: () => chain,
			first: async () => {
				const row = rows.get(id)

				return row ? { ...row, user: { firebaseUid: 'firebase-uid' } } : null
			},
		}

		return chain
	}

	const orm = {
		db: {
			orm: {
				public: {
					Session: {
						create: prisma.session.create,
						whereUnique: ({ id }: { id: string }) => lookup(id),
						where: (where: { id: string }) => ({
							updateFirst: (data: object) => prisma.session.update({ where, data }),
							updateAll: (data: object) => prisma.session.updateMany({ where, data }),
						}),
					},
				},
			},
		},
	}

	const auditLog = { log: vi.fn(async () => undefined) }

	const service = new SessionService(
		orm as never,
		auditLog as never,
		new CacheService(redis as never),
		redis as never,
	)

	return { service, prisma, redis, store, rows, auditLog }
}

describe('SessionService', () => {
	it('gives every sign in its own session, even for the very same token', async () => {
		const { service, rows } = build()

		const first = await service.createSession('user-1', 'same-token', decoded())
		const second = await service.createSession('user-1', 'same-token', decoded())

		expect(first.id).not.toBe(second.id)
		expect(rows.size).toBe(2)
	})

	it('accepts a sign in from the last 5 minutes and refuses an older one', () => {
		const { service } = build()
		const now = Math.floor(Date.now() / 1000)

		expect(() => service.assertRecentSignIn(decoded({ auth_time: now - 290 }))).not.toThrow()
		expect(() => service.assertRecentSignIn(decoded({ auth_time: now - 310 }))).toThrow(
			'Your sign in is too old. Please sign in again.',
		)
	})

	it('caches a live session for 60 seconds and an ended one for a day', async () => {
		const { service, store } = build()

		const { id } = await service.createSession('user-1', 'token', decoded())
		expect(store.get(`session:revoked:${id}`)).toMatchObject({
			value: JSON.stringify({ firebaseUid: 'firebase-uid', revoked: false }),
			ttl: 60,
		})

		await service.revokeSession(id, 'firebase-uid', 'user-1')
		expect(store.get(`session:revoked:${id}`)).toMatchObject({
			value: JSON.stringify({ firebaseUid: 'firebase-uid', revoked: true }),
			ttl: 86400,
		})
	})

	it('ends only the session it is given', async () => {
		const { service, prisma } = build()

		await service.revokeSession('session-a', 'firebase-uid', 'user-1')

		expect(prisma.session.updateMany).toHaveBeenCalledWith(
			expect.objectContaining({ where: { id: 'session-a', revoked: false } }),
		)
	})

	it('moves expiry forward only, never back, and leaves the sign in time alone', async () => {
		const { service, prisma, rows } = build()
		const { id } = await service.createSession('user-1', 'token', decoded())
		const original = rows.get(id)

		await service.keepSessionCurrent(id, decoded({ exp: Math.floor(Date.now() / 1000) + 7200 }))

		const [{ data }] = prisma.session.update.mock.calls[0] as unknown as [
			{ data: Record<string, unknown> },
		]
		expect(data.expiresAt).toBeInstanceOf(Date)
		expect(data).not.toHaveProperty('issuedAt')
		expect(rows.get(id)?.issuedAt).toEqual(original?.issuedAt)

		// A late, older token does not move it back, and the minute cache skips a second write.
		prisma.session.update.mockClear()
		await service.keepSessionCurrent(id, decoded({ exp: Math.floor(Date.now() / 1000) + 60 }))
		expect(prisma.session.update).not.toHaveBeenCalled()
	})

	it('answers from the database when Redis is down', async () => {
		const { service } = build({ redisDown: true })
		const { id } = await service.createSession('user-1', 'token', decoded())

		await expect(service.getSessionEntry(id)).resolves.toEqual({
			firebaseUid: 'firebase-uid',
			revoked: false,
		})
		await expect(service.getSessionEntry('missing')).resolves.toBeNull()
	})
})
