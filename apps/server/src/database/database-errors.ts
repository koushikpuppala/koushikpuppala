import { asSqlError } from './sql-error'

// PostgreSQL states for a server that is shutting down or out of connections, plus class 08 (connection
// exceptions).
const UNAVAILABLE_SQL_STATES = new Set(['57P01', '57P02', '57P03', '53300'])

export const isDatabaseUnavailableError = (error: unknown): boolean => {
	const sql = asSqlError(error)

	if (sql?.kind === 'sql_connection') return true

	if (sql?.sqlState && (sql.sqlState.startsWith('08') || UNAVAILABLE_SQL_STATES.has(sql.sqlState)))
		return true

	return false
}
