import { Prisma } from '@repo/prisma'
import { asSqlError } from './sql-error'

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

// PostgreSQL states for a server that is shutting down or out of connections, plus class 08 (connection
// exceptions).
const UNAVAILABLE_SQL_STATES = new Set(['57P01', '57P02', '57P03', '53300'])

export const isDatabaseUnavailableError = (error: unknown): boolean => {
	const sql = asSqlError(error)

	if (sql?.kind === 'sql_connection') return true

	if (sql?.sqlState && (sql.sqlState.startsWith('08') || UNAVAILABLE_SQL_STATES.has(sql.sqlState)))
		return true

	if (error instanceof Prisma.PrismaClientInitializationError) return true

	return error instanceof Prisma.PrismaClientKnownRequestError && UNAVAILABLE_CODES.has(error.code)
}
