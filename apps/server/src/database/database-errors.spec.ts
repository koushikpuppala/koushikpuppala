import { PrismaPg } from '@prisma/adapter-pg'
import { describe, expect, it } from 'vitest'
import { PrismaClient, contract, postgres } from '@repo/prisma'
import { isDatabaseUnavailableError } from './database-errors'

describe('isDatabaseUnavailableError', () => {
	it('recognises the error a real query raises when nothing is listening', async () => {
		const prisma = new PrismaClient({
			adapter: new PrismaPg({ connectionString: 'postgresql://a:b@127.0.0.1:1/none' }),
		})
		const error = await prisma.user.count().catch((raised: unknown) => raised)

		await prisma.$disconnect()

		expect(isDatabaseUnavailableError(error)).toBe(true)
	})

	it('recognises the error the Prisma 8 client raises when nothing is listening', async () => {
		const db = postgres({ contract, url: 'postgresql://a:b@127.0.0.1:1/none' })
		const error = await db.orm.public.User.first().catch((raised: unknown) => raised)

		await db.close()

		expect(isDatabaseUnavailableError(error)).toBe(true)
	})

	it.each(['08006', '57P01', '53300'])('treats PostgreSQL state %s as unavailable', sqlState => {
		expect(isDatabaseUnavailableError({ kind: 'sql_query', sqlState })).toBe(true)
	})

	it('does not treat a constraint violation as unavailable', () => {
		expect(isDatabaseUnavailableError({ kind: 'sql_query', sqlState: '23505' })).toBe(false)
	})

	it('leaves other failures alone', () => {
		expect(isDatabaseUnavailableError(new Error('boom'))).toBe(false)
	})
})
