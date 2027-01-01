import { asSqlError } from './sql-error'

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
			const isTransient = asSqlError(error)?.kind === 'sql_connection'

			// Some driver failures are plain errors with no kind, so the message text is matched too.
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
