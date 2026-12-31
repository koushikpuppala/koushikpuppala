import { init } from '@sentry/nestjs'
import { nodeProfilingIntegration } from '@sentry/profiling-node'
// A relative path, because this file loads before anything that resolves the path aliases.
import { redact } from './common/logger/redact'

init({
	tracesSampleRate: 1.0,
	dsn: process.env.SENTRY_DSN,
	profileSessionSampleRate: 1.0,
	integrations: [nodeProfilingIntegration()],
	// Whatever an event carries is redacted before it leaves the process, including events the logger
	// did not build. Events nest deeply (exception values and stack frames), so the cap is raised.
	beforeSend: event => redact(event, 25) as typeof event,
	beforeBreadcrumb: breadcrumb => redact(breadcrumb, 25) as typeof breadcrumb,
})
