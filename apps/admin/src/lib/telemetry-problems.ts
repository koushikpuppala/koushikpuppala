import type { MetricsStats } from 'types/api'
import type { TelemetryProblem } from 'types/components/admin'

export const ERROR_RATE_LIMIT = 0.05
export const SLOW_ENDPOINT_MS = 1000

// The stats response has no per-endpoint error counts or percentiles, so the server error share is
// measured over all recorded requests and slowness over each busy endpoint's average.
export const findTelemetryProblems = (stats: MetricsStats): TelemetryProblem[] => {
	const problems: TelemetryProblem[] = []
	const failures = stats.statusBreakdown['5xx']

	if (stats.totalRequests > 0 && failures / stats.totalRequests >= ERROR_RATE_LIMIT)
		problems.push({
			id: 'errors',
			title: 'Server errors are high',
			detail: `${failures} of ${stats.totalRequests} requests (${((failures / stats.totalRequests) * 100).toFixed(1)}%) failed with a 5xx status.`,
		})

	for (const endpoint of stats.topEndpoints)
		if (endpoint.avgDuration >= SLOW_ENDPOINT_MS)
			problems.push({
				id: `slow-${endpoint.method}-${endpoint.endpoint}`,
				title: `${endpoint.method} ${endpoint.endpoint} is slow`,
				detail: `Averages ${endpoint.avgDuration} ms over ${endpoint.count} requests.`,
			})

	return problems
}
