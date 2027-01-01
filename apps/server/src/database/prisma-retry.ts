import { Prisma } from '@repo/prisma'
import { asSqlError } from './sql-error'

// P1001 unreachable, P1002 timeout, P1008 operation timeout, P1017 connection closed.
const TRANSIENT_PRISMA_ERRORS = ['P1001', 'P1002', 'P1008', 'P1017']

export const withPrismaRetry = async <T>(
	fn: () => Promise<T>,
	retries = 3,
	delay = 500,
): Promise<T> => {
	let attempt = 0
	while (attempt < retries) {
		try {
			return await fn()
		} catch (error) {
			attempt++
			const isTransient =
				asSqlError(error)?.kind === 'sql_connection' ||
				(error instanceof Prisma.PrismaClientKnownRequestError &&
					TRANSIENT_PRISMA_ERRORS.includes(error.code))

			// Some driver failures carry no Prisma code, so the message text is matched too.
			const isConnectionError =
				error instanceof Error &&
				(error.message.includes("Can't reach database server") ||
					error.message.includes('connection timeout') ||
					error.message.includes('Connection closed'))

			if ((isTransient || isConnectionError) && attempt < retries) {
				const backoff = delay * 2 ** (attempt - 1)
				await new Promise(resolve => setTimeout(resolve, backoff))
				continue
			}
			throw error
		}
	}
	return fn()
}
