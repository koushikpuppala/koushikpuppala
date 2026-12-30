import type { Request } from 'express'
import type { CodedError, RequestMeta } from 'types/server'
import type { CanActivate, ExecutionContext } from '@nestjs/common'

import { isUUID } from 'class-validator'
import { Reflector } from '@nestjs/core'
import { fromFirebaseToken, toAuthenticatedUser, UserAccountService } from 'modules/user'
import { UserStatus } from '@repo/prisma'
import { FirebaseService } from 'firebase/firebase.service'
import { SessionService } from 'modules/auth/session.service'
import { SESSION_ID_HEADER } from 'modules/auth/session.constants'
import { LoggerService } from 'common/logger/logger.service'
import { IS_PUBLIC_KEY } from 'common/decorators/public.decorator'
import {
	Injectable,
	HttpException,
	UnauthorizedException,
	ServiceUnavailableException,
} from '@nestjs/common'
import { ALLOW_UNREGISTERED_USER_KEY } from 'common/decorators/allow-unregistered-user.decorator'

// One sentence for every way a session id can be wrong, so a caller cannot learn which ids exist.
const SESSION_REFUSED = 'Session has been revoked or expired.'

// Failures that say nothing about the token: Firebase could not be asked.
const UNCHECKED = new Set(['app/network-error', 'app/network-timeout', 'auth/internal-error'])

@Injectable()
export class FirebaseAuthGuard implements CanActivate {
	constructor(
		private readonly reflector: Reflector,
		private readonly firebase: FirebaseService,
		private readonly accounts: UserAccountService,
		private readonly sessionService: SessionService,
		private readonly logger: LoggerService,
	) {}

	private extractBearerToken(authorization?: string): string {
		if (!authorization) throw new UnauthorizedException('Authorization header is missing')

		if (!authorization.startsWith('Bearer '))
			throw new UnauthorizedException('Invalid authorization header')

		const token = authorization.slice(7).trim()

		if (!token) throw new UnauthorizedException('Bearer token is missing')

		return token
	}

	private async verifyFirebaseToken(token: string, meta: RequestMeta) {
		try {
			const decoded = await this.firebase.verifyIdToken(token, true, meta)

			// Required even for stored accounts. Accounts an admin creates are marked verified and Google
			// accounts arrive verified, so this stops only a password account nobody has confirmed.
			if (!decoded.email_verified) throw new UnauthorizedException('Email address is not verified.')

			return decoded
		} catch (error) {
			if (error instanceof HttpException) throw error

			// The studio signs a person out on 401, so a check that could not be made is not one.
			if (UNCHECKED.has((error as CodedError).code ?? ''))
				throw new ServiceUnavailableException(
					'Sign in cannot be checked right now. Please try again.',
				)

			throw new UnauthorizedException('Invalid or expired authentication token')
		}
	}

	// Checks the id before any database call, so a bad value answers 401 and never a Prisma error.
	private async checkSession(request: Request, firebaseUid: string): Promise<string> {
		const header = request.headers[SESSION_ID_HEADER]
		const sessionId = Array.isArray(header) ? undefined : header

		const refuse = (reason: string): never => {
			// The reason stays in the log; the person gets the same sentence either way.
			this.logger.warn(`Session refused: ${reason}`, FirebaseAuthGuard.name, {
				requestId: request.requestId,
			})

			throw new UnauthorizedException(SESSION_REFUSED)
		}

		if (!sessionId) return refuse('no session id')
		if (!isUUID(sessionId)) return refuse('malformed session id')

		const entry = await this.sessionService.getSessionEntry(sessionId)

		if (!entry) return refuse('unknown session id')

		// Checked on every request, so a cached entry cannot be used by another account.
		if (entry.firebaseUid !== firebaseUid) return refuse('session belongs to another account')
		if (entry.revoked) return refuse('session has ended')

		return sessionId
	}

	private metadata(context: ExecutionContext, key: string) {
		return this.reflector.getAllAndOverride<boolean>(key, [
			context.getHandler(),
			context.getClass(),
		])
	}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		if (this.metadata(context, IS_PUBLIC_KEY)) return true

		const request = context.switchToHttp().getRequest<Request>()

		const token = this.extractBearerToken(request.headers.authorization)

		const meta: RequestMeta = { requestId: request.requestId, endpoint: request.originalUrl }

		const decoded = await this.verifyFirebaseToken(token, meta)

		request.token = token
		request.decodedToken = decoded

		// Login creates the session id, so it has none to check yet and ignores any that arrives.
		if (this.metadata(context, ALLOW_UNREGISTERED_USER_KEY)) {
			request.user = fromFirebaseToken(decoded)

			return true
		}

		// verifyIdToken only sees Firebase-side revocation; this also catches sessions ended through the
		// API.
		const sessionId = await this.checkSession(request, decoded.uid)

		request.sessionId = sessionId

		const user = await this.accounts.findByFirebaseUid(decoded.uid, meta)

		if (!user) throw new UnauthorizedException('User is not registered. Please sign in first.')

		if (user.status !== UserStatus.ACTIVE)
			throw new UnauthorizedException('Your account is inactive.')

		await this.sessionService.keepSessionCurrent(sessionId, decoded)

		request.user = toAuthenticatedUser(user)

		return true
	}
}
