import type { Request, Response } from 'express'
import type { LoggerService } from 'common/logger/logger.service'

import { describe, expect, it, vi } from 'vitest'
import { createAclMiddleware } from './acl.middleware'
import type { AclService } from './acl.service'

const setup = (decision: 'allow' | 'block') => {
	const acl = { decide: vi.fn(() => decision) } as unknown as AclService
	const logger = { warn: vi.fn() } as unknown as LoggerService
	const json = vi.fn()
	const status = vi.fn(() => ({ json }))
	const next = vi.fn()

	const run = (overrides: Partial<Request> = {}) =>
		createAclMiddleware(acl, logger)(
			{
				ip: '203.0.113.9',
				path: '/api/v1/socials/visible',
				method: 'GET',
				originalUrl: '/api/v1/socials/visible',
				headers: { 'user-agent': 'curl/8' },
				socket: { remoteAddress: '127.0.0.1' },
				...overrides,
			} as unknown as Request,
			{ status } as unknown as Response,
			next,
		)

	return { acl, logger, json, status, next, run }
}

describe('ACL middleware', () => {
	it('passes an allowed request on, deciding from req.ip, the user agent and the path', () => {
		const { acl, next, run } = setup('allow')

		run()

		expect(next).toHaveBeenCalledOnce()
		expect(acl.decide).toHaveBeenCalledWith({
			ip: '203.0.113.9',
			userAgent: 'curl/8',
			path: '/api/v1/socials/visible',
		})
	})

	it('answers 403 and logs a blocked request without calling the route', () => {
		const { logger, json, status, next, run } = setup('block')

		run()

		expect(next).not.toHaveBeenCalled()
		expect(status).toHaveBeenCalledWith(403)
		expect(json).toHaveBeenCalledWith(
			expect.objectContaining({ error: true, statusCode: 403, message: 'Access denied.' }),
		)
		expect(logger.warn).toHaveBeenCalledOnce()
	})

	it('never blocks the health check', () => {
		const { acl, next, run } = setup('block')

		run({ path: '/api/health' })

		expect(next).toHaveBeenCalledOnce()
		expect(acl.decide).not.toHaveBeenCalled()
	})
})
