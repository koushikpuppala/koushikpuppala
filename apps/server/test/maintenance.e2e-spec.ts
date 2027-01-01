import { ApiMetricService } from 'modules/api-metric/api-metric.service'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, resetState, type TestApp } from './helpers'

const DAY = 86_400_000

describe('housekeeping (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())
	beforeEach(() => resetState(t.db))

	it('removes API metrics older than 90 days and keeps the rest', async () => {
		const metric = (requestId: string, ageInDays: number) => ({
			requestId,
			ip: '127.0.0.1',
			method: 'GET',
			status: 200,
			duration: 5,
			endpoint: 'GET /api/v1/home',
			userAgent: 'test',
			createdAt: new Date(Date.now() - ageInDays * DAY),
		})
		await t.db.ApiMetric.createAll([metric('old', 91), metric('recent', 89)])

		await t.app.get(ApiMetricService).removeExpired()

		const kept = await t.db.ApiMetric.select('requestId').all()
		expect(kept).toEqual([{ requestId: 'recent' }])
	})
})
