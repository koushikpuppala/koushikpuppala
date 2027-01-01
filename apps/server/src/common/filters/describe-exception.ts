import type { DescribedError, SqlError } from 'types/server'

import { Prisma } from '@repo/prisma'
import { asSqlError } from 'database/sql-error'
import { isDatabaseUnavailableError } from 'database/database-errors'
import { HttpException, HttpStatus } from '@nestjs/common'

const FALLBACK = 'Internal Server Error'
const UNEXPECTED = 'An unexpected error occurred. Please try again later.'

export const toMessage = (raw: unknown): string =>
	Array.isArray(raw) ? raw.join(', ') : typeof raw === 'string' ? raw : FALLBACK

const PRISMA_ERRORS: Record<string, DescribedError> = {
	P2025: {
		status: HttpStatus.NOT_FOUND,
		rawMessage: 'Record not found in database',
		clientMessage: 'Requested record was not found.',
	},
	P2003: {
		status: HttpStatus.BAD_REQUEST,
		rawMessage: 'Foreign key constraint violated',
		clientMessage: 'Referenced entity does not exist.',
	},
	P2014: {
		status: HttpStatus.BAD_REQUEST,
		rawMessage: 'Required relation constraint violated',
		clientMessage: 'Required relational dependency missing.',
	},
}

const describeHttp = (exception: HttpException): DescribedError => {
	const body = exception.getResponse()
	const rawMessage =
		typeof body === 'object' && body !== null
			? ((body as Record<string, unknown>).message ?? (body as Record<string, unknown>).error)
			: body

	return { status: exception.getStatus(), rawMessage, clientMessage: toMessage(rawMessage) }
}

// PostgreSQL leaves the column empty for a unique violation, but names the constraint
// `<table>_<columns>_key`, so the field is what remains after the table and the suffix.
const violatedField = ({ constraint, table }: SqlError): string => {
	if (!constraint) return 'field'

	const columns = constraint.replace(/_key$/, '')

	return table && columns.startsWith(`${table}_`) ? columns.slice(table.length + 1) : columns
}

const describeSql = (error: SqlError): DescribedError => {
	if (error.sqlState === '23505') {
		const field = violatedField(error)

		return {
			status: HttpStatus.CONFLICT,
			rawMessage: `Unique constraint violation on ${field}`,
			clientMessage: `A conflict occurred: record with this ${field} already exists.`,
		}
	}

	if (error.sqlState === '23503')
		return {
			status: HttpStatus.BAD_REQUEST,
			rawMessage: 'Foreign key constraint violated',
			clientMessage: 'Referenced entity does not exist.',
		}

	// A malformed uuid or an unknown enum value, which Prisma 7 refused before the query ran.
	if (error.sqlState === '22P02')
		return {
			status: HttpStatus.BAD_REQUEST,
			rawMessage: `Invalid input (${error.sqlState})`,
			clientMessage: 'Invalid database query parameters.',
		}

	return {
		status: HttpStatus.BAD_REQUEST,
		rawMessage: `Database error ${error.sqlState ?? 'unknown'}`,
		clientMessage: 'Database request could not be completed.',
	}
}

const describePrisma = (exception: Prisma.PrismaClientKnownRequestError): DescribedError => {
	if (exception.code === 'P2002') {
		const target = exception.meta?.target
		const fields = Array.isArray(target) ? (target as string[]).join(', ') : 'field'

		return {
			status: HttpStatus.CONFLICT,
			rawMessage: `Unique constraint violation on ${fields}`,
			clientMessage: `A conflict occurred: record with this ${fields} already exists.`,
		}
	}

	return (
		PRISMA_ERRORS[exception.code] ?? {
			status: HttpStatus.BAD_REQUEST,
			rawMessage: `Prisma error ${exception.code}: ${exception.message}`,
			clientMessage: 'Database request could not be completed.',
		}
	)
}

export const describeException = (exception: unknown, production: boolean): DescribedError => {
	if (exception instanceof HttpException) return describeHttp(exception)

	if (isDatabaseUnavailableError(exception))
		return {
			status: HttpStatus.SERVICE_UNAVAILABLE,
			rawMessage: (exception as Error).message,
			clientMessage: 'Service temporarily unavailable. Please try again shortly.',
		}

	const sql = asSqlError(exception)

	if (sql?.kind === 'sql_query') return describeSql(sql)

	if (exception instanceof Prisma.PrismaClientKnownRequestError) return describePrisma(exception)

	if (exception instanceof Prisma.PrismaClientValidationError)
		return {
			status: HttpStatus.BAD_REQUEST,
			rawMessage: exception.message,
			clientMessage: 'Invalid database query parameters.',
		}

	const rawMessage = exception instanceof Error ? exception.message : FALLBACK

	return {
		status: HttpStatus.INTERNAL_SERVER_ERROR,
		rawMessage,
		clientMessage: production ? UNEXPECTED : toMessage(rawMessage),
	}
}
