import type { SqlError } from 'types/server'

export const asSqlError = (error: unknown): SqlError | undefined => {
	const kind = (error as SqlError | null | undefined)?.kind

	return kind === 'sql_query' || kind === 'sql_connection' ? (error as SqlError) : undefined
}

export const sqlStateOf = (error: unknown): string | undefined => {
	const sql = asSqlError(error)

	return sql?.kind === 'sql_query' ? sql.sqlState : undefined
}
