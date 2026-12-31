import { describe, expect, it } from 'vitest'
import { findTelemetryProblems } from 'lib/telemetry-problems'

const stats = (over: Partial<Parameters<typeof findTelemetryProblems>[0]> = {}) => ({
	totalRequests: 100,
	avgDurationMs: 50,
	minDurationMs: 1,
	maxDurationMs: 200,
	statusBreakdown: { '2xx': 95, '3xx': 0, '4xx': 5, '5xx': 0 },
	topEndpoints: [],
	...over,
})

describe('findTelemetryProblems', () => {
	it('is empty when all is clear', () => {
		expect(findTelemetryProblems(stats())).toEqual([])
	})

	it('flags a 5xx share of 5% or more', () => {
		const problems = findTelemetryProblems(
			stats({ statusBreakdown: { '2xx': 95, '3xx': 0, '4xx': 0, '5xx': 5 } }),
		)
		expect(problems.map(p => p.id)).toEqual(['errors'])
	})

	it('flags endpoints averaging 1000 ms or more', () => {
		const problems = findTelemetryProblems(
			stats({
				topEndpoints: [
					{ endpoint: '/a', method: 'GET', count: 4, avgDuration: 999 },
					{ endpoint: '/b', method: 'POST', count: 2, avgDuration: 1000 },
				],
			}),
		)
		expect(problems.map(p => p.title)).toEqual(['POST /b is slow'])
	})
})
