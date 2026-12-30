import type { Request, RequestHandler, Response } from 'express'

import { LoggerService } from 'common/logger/logger.service'
import { AclService } from './acl.service'

// The container health check carries no credentials and must keep working whatever the rules say.
const ALWAYS_ALLOWED_PATH = '/api/health'

const MAX_LOGGED_USER_AGENT = 200

export const createAclMiddleware =
	(acl: AclService, logger: LoggerService): RequestHandler =>
	(req: Request, res: Response, next) => {
		if (req.path === ALWAYS_ALLOWED_PATH) return next()

		const userAgent = req.headers['user-agent'] ?? ''

		const decision = acl.decide({
			ip: req.ip ?? req.socket.remoteAddress ?? '',
			userAgent,
			path: req.path,
		})

		if (decision === 'allow') return next()

		logger.warn('Request blocked by an ACL rule', 'AclMiddleware', {
			ip: req.ip,
			path: req.path,
			method: req.method,
			requestId: req.requestId,
			userAgent: userAgent.slice(0, MAX_LOGGED_USER_AGENT),
		})

		res.status(403).json({
			error: true,
			statusCode: 403,
			message: 'Access denied.',
			requestId: req.requestId,
			timestamp: new Date().toISOString(),
			endpoint: `${req.method} ${req.originalUrl}`,
		})
	}
