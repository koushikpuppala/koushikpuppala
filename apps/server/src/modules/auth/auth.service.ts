import type { AuthenticatedUser, LoginResult } from 'types/auth'
import type { RequestMeta, SessionContext } from 'types/server'

import { UserAccountService } from 'modules/user'
import { SessionService } from './session.service'
import { Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common'

@Injectable()
export class AuthService {
	constructor(
		private readonly accounts: UserAccountService,
		private readonly sessions: SessionService,
	) {}

	async login(
		user: AuthenticatedUser,
		meta: RequestMeta,
		session: SessionContext,
	): Promise<LoginResult> {
		const { token, decodedToken } = session

		// FirebaseAuthGuard always sets both before login runs.
		if (!token || !decodedToken)
			throw new UnauthorizedException('Invalid or expired authentication token')

		this.sessions.assertRecentSignIn(decodedToken)

		const account = await this.accounts.syncFirebaseUser(user, meta)

		if (!account.id) throw new InternalServerErrorException('The account has no id.')

		const created = await this.sessions.createSession(
			account.id,
			token,
			decodedToken,
			session.ip,
			session.userAgent,
		)

		return { ...account, sessionId: created.id }
	}
}
