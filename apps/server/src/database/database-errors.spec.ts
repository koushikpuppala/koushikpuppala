import { PrismaPg } from '@prisma/adapter-pg'
import { describe, expect, it } from 'vitest'
import { PrismaClient } from '@repo/prisma'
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

	it('leaves other failures alone', () => {
		expect(isDatabaseUnavailableError(new Error('boom'))).toBe(false)
	})
})
