import type { ApiMetricInput } from 'types/server'
import { and, or } from '@repo/prisma'
import { OrmService } from 'database'
import { Injectable } from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'
import { createdAtRange } from 'common/utils/date-range.util'
import { escapeLike, containsPattern } from 'common/utils/like.util'
import { QueryApiMetricDto } from './dto/query-api-metric.dto'
import { successResponse } from 'common/interfaces/api-response.interface'

// API metrics older than this are deleted. The audit log has no limit.
const RETENTION_DAYS = 90
const DAY_MS = 86_400_000

@Injectable()
export class ApiMetricService {
	constructor(private readonly orm: OrmService) {}

	private get metrics() {
		return this.orm.db.orm.public.ApiMetric
	}

	async create(data: ApiMetricInput) {
		return this.metrics.create(data)
	}

	@Cron(CronExpression.EVERY_DAY_AT_3AM, {
		name: 'remove-old-api-metrics',
		waitForCompletion: true,
	})
	async removeExpired() {
		const cutoff = new Date(Date.now() - RETENTION_DAYS * DAY_MS)

		await this.metrics.where(metric => metric.createdAt.lt(cutoff)).deleteAll()
	}

	async findAll(query: QueryApiMetricDto) {
		const { page = 1, limit = 20, status, method, from, to } = query
		const skip = (page - 1) * limit
		const keyword = query.search?.trim()
		const search = keyword ? containsPattern(keyword) : undefined
		const createdAt = createdAtRange(from, to)

		const matching = this.metrics
			.with(q => status !== undefined && q.where({ status }))
			.with(q => method && q.where(metric => metric.method.ilike(escapeLike(method))))
			.with(q => createdAt?.gte && q.where(metric => metric.createdAt.gte(createdAt.gte as Date)))
			.with(q => createdAt?.lte && q.where(metric => metric.createdAt.lte(createdAt.lte as Date)))
			.with(
				q =>
					search !== undefined &&
					q.where(metric =>
						or(
							metric.endpoint.ilike(search),
							metric.ip.ilike(search),
							metric.requestId.ilike(search),
						),
					),
			)

		const [items, counted] = await Promise.all([
			matching
				.orderBy([metric => metric.createdAt.desc(), metric => metric.id.asc()])
				.offset(skip)
				.limit(limit)
				.all(),
			matching.aggregate(a => ({ total: a.count() })),
		])

		return successResponse(items, 'API metrics fetched successfully.', counted.total)
	}

	async getStats() {
		const inRange = async (min: number, max?: number) => {
			const { count } = await this.metrics
				.where(metric =>
					max === undefined
						? metric.status.gte(min)
						: and(metric.status.gte(min), metric.status.lt(max)),
				)
				.aggregate(a => ({ count: a.count() }))

			return count
		}

		const [overall, status2xx, status3xx, status4xx, status5xx, topEndpoints] = await Promise.all([
			this.metrics.aggregate(a => ({
				total: a.count(),
				avg: a.avg('duration'),
				min: a.min('duration'),
				max: a.max('duration'),
			})),
			inRange(200, 300),
			inRange(300, 400),
			inRange(400, 500),
			inRange(500),
			this.topEndpoints(),
		])

		return successResponse(
			{
				totalRequests: overall.total,
				minDurationMs: overall.min || 0,
				maxDurationMs: overall.max || 0,
				avgDurationMs: Math.round(overall.avg || 0),
				statusBreakdown: { '2xx': status2xx, '3xx': status3xx, '4xx': status4xx, '5xx': status5xx },
				topEndpoints,
			},
			'API metrics stats calculated successfully.',
		)
	}

	// Groups cannot be ordered by an aggregate in the Prisma 8 client, so this one ranking is written
	// as SQL. It takes no input, so nothing is interpolated.
	private async topEndpoints() {
		const { db } = this.orm

		const rows = await db.query(
			db.raw.sql`
				SELECT endpoint, method, count(*)::int4 AS count, round(avg(duration))::int4 AS avg_duration
				FROM api_metrics
				GROUP BY endpoint, method
				ORDER BY count(*) DESC, endpoint ASC, method ASC
				LIMIT 8`
				.returnsRow({
					endpoint: 'pg/text@1',
					method: 'pg/text@1',
					count: 'pg/int4@1',
					avg_duration: 'pg/int4@1',
				})
				.build(),
		)

		return rows.map(row => ({
			endpoint: row.endpoint,
			method: row.method,
			count: row.count,
			avgDuration: row.avg_duration,
		}))
	}
}
