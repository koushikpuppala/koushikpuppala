import { Prisma } from '@repo/prisma'

// Prisma codes that mean the database could not be used at all, as opposed to a bad query.
const UNAVAILABLE_CODES = new Set([
	'P1000', // Authentication failed against the database server
	'P1001', // Can't reach database server
	'P1002', // The server was reached but the connection timed out
	'P1008', // Operations timed out
	'P1010', // User was denied access on the database
	'P1011', // Error opening a TLS connection
	'P1017', // Server closed the connection
])

export const isDatabaseUnavailableError = (error: unknown): boolean => {
	if (error instanceof Prisma.PrismaClientInitializationError) return true

	return error instanceof Prisma.PrismaClientKnownRequestError && UNAVAILABLE_CODES.has(error.code)
}
