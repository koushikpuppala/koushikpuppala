import type { HealthStatusData } from 'types/api'

import { Injectable } from '@nestjs/common'
import { RedisService } from 'redis/redis.service'
import { OrmService } from 'database/orm.service'
import { ApiResponse, successResponse } from 'common/interfaces/api-response.interface'

@Injectable()
export class HealthService {
	constructor(
		private readonly orm: OrmService,
		private readonly redis: RedisService,
	) {}

	async check(): Promise<ApiResponse<HealthStatusData>> {
		const started = Date.now()
		let database = 'down'

		try {
			const { db } = this.orm

			await db.query(db.raw.sql`SELECT 1 AS ok`.returnsRow({ ok: 'pg/int4@1' }).build())
			database = 'up'
		} catch {}

		let redis = 'down'

		try {
			await this.redis.ping()
			redis = 'up'
		} catch {}

		const data: HealthStatusData = {
			uptime: process.uptime(),
			services: { database, redis },
			timestamp: new Date().toISOString(),
			responseTime: `${Date.now() - started}ms`,
			// A down dependency shows as 'degraded' with HTTP 200, so the Docker healthcheck fails only
			// when the API itself is unreachable.
			status: database === 'up' && redis === 'up' ? 'ok' : 'degraded',
		}

		return successResponse(data, 'Health check successful.')
	}
}
