import type { AuthProvider, UserRole, UserStatus } from '../enums/index'

export type RequestContext = {
	ip: string
	host: string
	origin: string
	protocol: string
	language: string
	userAgent: string
}

export type AuthenticatedUser = {
	id?: string
	email: string
	role?: UserRole
	photoUrl?: string
	status?: UserStatus
	firebaseUid: string
	displayName?: string
	provider: AuthProvider
	emailVerified: boolean
}

// The account plus the id of the session this sign in just created.
export type LoginResult = AuthenticatedUser & { sessionId: string }

export type AuthUserResponse = Pick<
	AuthenticatedUser,
	'id' | 'email' | 'displayName' | 'role' | 'photoUrl'
>

// What the admin reads from POST /auth/login: the account plus the id of the session it started.
export type AuthLoginResponse = AuthUserResponse & { sessionId?: string }

export type SessionWatchOptions = {
	active: boolean
	onUser: (user: AuthUserResponse) => void
	onRefused: (reason: string | null) => void
}

export type SessionUser = {
	id: string
	email: string
	displayName: string
	role: UserRole
	avatarUrl?: string
}

export type AuthStage = 'session' | 'access' | 'ready' | 'signed-out'

export type AuthNoticeKind = 'refused' | 'ended' | 'unavailable'

export type AuthNotice = {
	kind: AuthNoticeKind
	title: string
	detail?: string
}

// An Error that remembers the HTTP status the API answered with, so a screen can tell a refusal from an outage.
export type AuthRequestError = Error & { statusCode?: number }

export type SignInMethod = 'password' | 'google'

export type AuthContextValue = {
	user: SessionUser | null
	loading: boolean
	stage: AuthStage
	notice: AuthNotice | null
	login: (email: string, pass: string) => Promise<AuthNotice | null>
	loginWithGoogle: () => Promise<AuthNotice | null>
	recheck: () => Promise<AuthNotice | null>
	logout: () => Promise<void>
}
