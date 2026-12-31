import type { AuthenticatedUser } from 'types/auth'
import type { SessionCacheEntry } from 'types/server'

import { createHash, randomUUID } from 'node:crypto'
import { DecodedIdToken } from 'firebase-admin/auth'
import { AuditAction, UserRole } from '@repo/prisma'
import { DatabaseService } from 'database/database.service'
import { AuditLogService } from 'modules/audit-log/audit-log.service'
import { CacheService } from 'redis/cache.service'
import { RedisService } from 'redis/redis.service'
import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common'
import { ApiResponse, successResponse } from 'common/interfaces/api-response.interface'

// A sign in older than this cannot start a session. With sessions named by id, Firebase cannot tell
// the refreshed token of an ended device from a new sign in, so this keeps that device out instead.
const RECENT_SIGN_IN_SECONDS = 300

const LIVE_TTL_SECONDS = 60
const ENDED_TTL_SECONDS = 86400

const revokedKey = (sessionId: string) => `session:revoked:${sessionId}`
const seenKey = (sessionId: string) => `session:seen:${sessionId}`

@Injectable()
export class SessionService {
	constructor(
		private readonly prisma: DatabaseService,
		private readonly auditLog: AuditLogService,
		private readonly cacheService: CacheService,
		private readonly redisService: RedisService,
	) {}

	// The id is mixed in so two sign ins can never share a hash, even with the very same token.
	private hashToken(sessionId: string, token: string): string {
		return createHash('sha256').update(`${sessionId}:${token}`).digest('hex')
	}

	private async cacheEntry(sessionId: string, entry: SessionCacheEntry): Promise<void> {
		await this.redisService
			.set(
				revokedKey(sessionId),
				JSON.stringify(entry),
				entry.revoked ? ENDED_TTL_SECONDS : LIVE_TTL_SECONDS,
			)
			.catch(() => undefined)
	}

	// Checked before anything is written, so a refused sign in leaves no trace.
	assertRecentSignIn(decodedToken: DecodedIdToken): void {
		if (Date.now() / 1000 - decodedToken.auth_time > RECENT_SIGN_IN_SECONDS)
			throw new UnauthorizedException('Your sign in is too old. Please sign in again.')
	}

	async createSession(
		userId: string,
		token: string,
		decodedToken: DecodedIdToken,
		ip?: string,
		userAgent?: string,
	) {
		const id = randomUUID()

		const session = await this.prisma.session.create({
			data: {
				id,
				userId,
				tokenHash: this.hashToken(id, token),
				issuedAt: new Date(decodedToken.auth_time * 1000),
				expiresAt: new Date(decodedToken.exp * 1000),
				lastActivityAt: new Date(),
				ipAddress: ip || null,
				userAgent: userAgent || null,
			},
		})

		await this.auditLog.log({
			action: AuditAction.LOGIN,
			entity: 'Session',
			entityId: session.id,
			actorId: userId,
			ipAddress: ip,
			userAgent,
		})

		await this.cacheEntry(id, { firebaseUid: decodedToken.uid, revoked: false })

		return session
	}

	private async readEntry(sessionId: string): Promise<SessionCacheEntry | null> {
		const session = await this.prisma.session.findUnique({
			where: { id: sessionId },
			select: { revoked: true, user: { select: { firebaseUid: true } } },
		})

		if (!session) return null

		return { firebaseUid: session.user.firebaseUid, revoked: session.revoked }
	}

	// Who owns the session and whether it has ended, or null when no such session exists. The answer
	// is read on every request, so an ending written to Redis is seen at once.
	async getSessionEntry(sessionId: string): Promise<SessionCacheEntry | null> {
		try {
			const cached = await this.redisService.get(revokedKey(sessionId))

			if (cached) return JSON.parse(cached) as SessionCacheEntry
		} catch {}

		const entry = await this.readEntry(sessionId)

		if (entry) await this.cacheEntry(sessionId, entry)

		return entry
	}

	// The address and device stay as they were at sign in, so only the activity and the expiry move on.
	private async followSession(sessionId: string, decodedToken: DecodedIdToken): Promise<boolean> {
		const session = await this.prisma.session.findUnique({
			where: { id: sessionId },
			select: { expiresAt: true },
		})

		if (!session) return false

		const expiresAt = new Date(decodedToken.exp * 1000)

		await this.prisma.session.update({
			where: { id: sessionId },
			data: {
				lastActivityAt: new Date(),
				// An older token that arrives late must not move the session back.
				...(expiresAt > session.expiresAt && { expiresAt }),
			},
		})

		return true
	}

	// Done once a minute for each session, or on every request while Redis is down.
	async keepSessionCurrent(sessionId: string, decodedToken: DecodedIdToken) {
		await this.cacheService.remember(seenKey(sessionId), 60, () =>
			this.followSession(sessionId, decodedToken),
		)
	}

	// Ends one session and nothing else: the account stays signed in on its other devices.
	private async endSession(
		sessionId: string,
		firebaseUid: string,
		revokedBy?: string,
	): Promise<void> {
		await this.prisma.session.updateMany({
			where: { id: sessionId, revoked: false },
			data: { revoked: true, revokedAt: new Date(), ...(revokedBy && { revokedBy }) },
		})

		await this.cacheEntry(sessionId, { firebaseUid, revoked: true })
	}

	async revokeSession(sessionId: string, firebaseUid: string, userId: string) {
		await this.endSession(sessionId, firebaseUid)

		await this.auditLog.log({
			action: AuditAction.LOGOUT,
			entity: 'Session',
			entityId: sessionId,
			actorId: userId,
		})
	}

	async getSessionsForUser(user: AuthenticatedUser): Promise<ApiResponse<unknown[]>> {
		const isElevated = user.role === UserRole.ADMIN

		const sessions = await this.prisma.session.findMany({
			where: isElevated ? {} : { userId: user.id },
			orderBy: { lastActivityAt: 'desc' },
			select: {
				id: true,
				userId: true,
				revoked: true,
				revokedBy: true,
				revokedAt: true,
				issuedAt: true,
				expiresAt: true,
				lastActivityAt: true,
				ipAddress: true,
				userAgent: true,
				createdAt: true,
				user: { select: { email: true, displayName: true } },
			},
		})

		return successResponse(sessions, 'Sessions fetched successfully.', sessions.length)
	}

	async revokeSessionById(sessionId: string, userId: string): Promise<ApiResponse<null>> {
		const [session, user] = await this.prisma.$transaction([
			this.prisma.session.findUnique({
				where: { id: sessionId },
				select: {
					id: true,
					userId: true,
					revoked: true,
					issuedAt: true,
					user: { select: { firebaseUid: true } },
				},
			}),
			this.prisma.user.findUnique({
				where: { id: userId },
				select: { id: true, role: true },
			}),
		])

		if (!session) throw new NotFoundException('Session not found.')
		if (!user) throw new NotFoundException('User not found.')

		const isElevated = user.role === UserRole.ADMIN

		if (session.userId !== user.id && !isElevated)
			throw new UnauthorizedException('You do not have permission to revoke this session.')

		if (!session.revoked) {
			await this.endSession(session.id, session.user.firebaseUid, user.id)

			const { user: _owner, ...oldData } = session

			await this.auditLog.log({
				action: AuditAction.DELETE,
				entity: 'Session',
				entityId: session.id,
				actorId: userId,
				oldData,
				newData: { ...oldData, revoked: true, revokedBy: user.id },
			})
		}

		return successResponse(null, 'Session revoked successfully.')
	}
}
