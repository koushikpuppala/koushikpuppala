import type { Request } from 'express'
import type { ExecutionContext } from '@nestjs/common'
import type { AclRequest } from 'types/server'

import { createParamDecorator } from '@nestjs/common'

export const AclCaller = createParamDecorator(
	(_data: unknown, context: ExecutionContext): AclRequest => {
		const request = context.switchToHttp().getRequest<Request>()

		return {
			ip: request.ip ?? '',
			userAgent: request.headers['user-agent'] ?? '',
			path: request.path,
		}
	},
)
