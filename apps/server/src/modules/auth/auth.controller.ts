import type { RequestMeta } from 'types/server'
import { Meta } from 'common/decorators/meta.decorator'
import type { AuthenticatedUser } from 'types/auth'

import {
	Controller,
	Get,
	Post,
	Delete,
	Param,
	ParseUUIDPipe,
	Req,
	HttpCode,
	HttpStatus,
	UnauthorizedException,
} from '@nestjs/common'
import type { Request } from 'express'
import { UserRole } from '@repo/prisma'
import { ApiTags } from '@nestjs/swagger'
import { Throttle } from '@nestjs/throttler'
import { perMinute, THROTTLE_TTL_MS } from 'common/utils/throttle'
import { AuthService } from './auth.service'
import { SessionService } from './session.service'
import { Roles } from 'common/decorators/roles.decorator'
import { AuthenticatedUserResponse, LoginResponse } from './dto/auth.dto'
import { ApiEndpoint } from 'common/decorators/swagger.decorator'
import { CurrentUser } from 'common/decorators/current-user.decorator'
import { AllowUnregisteredUser } from 'common/decorators/allow-unregistered-user.decorator'

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
	constructor(
		private readonly authService: AuthService,
		private readonly sessionService: SessionService,
	) {}

	@Post('login')
	@Throttle({ default: { limit: perMinute('THROTTLE_LOGIN_LIMIT', 20), ttl: THROTTLE_TTL_MS } })
	@AllowUnregisteredUser()
	@ApiEndpoint({
		method: 'POST',
		endpoint: 'POST /api/v1/auth/login',
		summary: 'Login with Firebase ID Token',
		description:
			'Authenticates the Firebase user and starts a session. Only a token from a sign in made in the last 5 minutes is accepted. Send the returned sessionId as X-Session-Id on every other request.',
		type: LoginResponse,
		sessionHeader: false,
	})
	login(@CurrentUser() user: AuthenticatedUser, @Meta() meta: RequestMeta, @Req() req: Request) {
		return this.authService.login(user, meta, {
			token: req.token,
			decodedToken: req.decodedToken,
			ip: req.context?.ip,
			userAgent: req.context?.userAgent,
		})
	}

	@Get('me')
	@ApiEndpoint({
		method: 'GET',
		endpoint: 'GET /api/v1/auth/me',
		summary: 'Get current authenticated user',
		description: 'Returns the currently authenticated user.',
		type: AuthenticatedUserResponse,
	})
	me(@CurrentUser() user: AuthenticatedUser) {
		return user
	}

	@Post('logout')
	@HttpCode(HttpStatus.NO_CONTENT)
	@ApiEndpoint({
		method: 'POST',
		endpoint: 'POST /api/v1/auth/logout',
		summary: 'Logout current user',
		description: 'Ends the session named by X-Session-Id.',
	})
	async logout(@CurrentUser() user: AuthenticatedUser, @Req() req: Request) {
		if (!user.id) throw new UnauthorizedException('Not authenticated')

		// The guard sets both on every route except login.
		if (req.sessionId && req.decodedToken)
			await this.sessionService.revokeSession(req.sessionId, req.decodedToken.uid, user.id)
	}

	@Get('sessions')
	@Roles(UserRole.ADMIN)
	@ApiEndpoint({
		method: 'GET',
		endpoint: 'GET /api/v1/auth/sessions',
		summary: 'Get active and historical sessions',
		description: 'Returns a list of active and historical sessions (Super Admin & Admin).',
	})
	async getSessions(@CurrentUser() user: AuthenticatedUser) {
		if (!user.id) throw new UnauthorizedException('Not authenticated')

		return this.sessionService.getSessionsForUser(user)
	}

	@Delete('sessions/:id')
	@Roles(UserRole.ADMIN)
	@HttpCode(HttpStatus.NO_CONTENT)
	@ApiEndpoint({
		method: 'DELETE',
		endpoint: 'DELETE /api/v1/auth/sessions/:id',
		summary: 'Revoke session by ID',
		description: 'Revokes a specific session.',
	})
	async revokeSession(
		@Param('id', ParseUUIDPipe) sessionId: string,
		@CurrentUser() user: AuthenticatedUser,
	) {
		if (!user.id) throw new UnauthorizedException('Not authenticated')

		await this.sessionService.revokeSessionById(sessionId, user.id)
	}
}
