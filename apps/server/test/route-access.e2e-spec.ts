import { DiscoveryService, Reflector } from '@nestjs/core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { ROLES_KEY } from 'common/decorators/roles.decorator'
import { IS_PUBLIC_KEY } from 'common/decorators/public.decorator'
import { UserRole } from '@repo/prisma'
import { authHeaders, bootApp, createUser, resetState, type TestApp } from './helpers'

// Routes deliberately open to every signed in user, whatever their role. A new route that is neither
// @Public nor @Roles must be added here on purpose, so it cannot ship unprotected by accident.
const ANY_SIGNED_IN_USER = ['AuthController.login', 'AuthController.me', 'AuthController.logout']

// Routes that need no sign in at all. A new one has to be listed here on purpose too.
const PUBLIC_ROUTES = [
	'AboutController.getPublished',
	'ContactController.submit',
	'EducationController.getPublished',
	'ExperienceController.getPublished',
	'HealthController.check',
	'HomeController.getPublished',
	'MetadataController.getAllPublished',
	'MetadataController.getByKey',
	'MetadataController.getByPath',
	'ProjectController.getBySlug',
	'ProjectController.getPublished',
	'ResumeController.download',
	'ResumeController.getLatest',
	'ServiceController.getPublished',
	'SkillController.getPublished',
	'SocialController.getVisible',
]

describe('route access (e2e)', () => {
	let t: TestApp

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())

	it('gives every route an explicit access decision', () => {
		const discovery = t.app.get(DiscoveryService, { strict: false })
		const reflector = t.app.get(Reflector)

		const open: string[] = []
		const publicRoutes: string[] = []
		let inspected = 0

		for (const { instance, metatype } of discovery.getControllers()) {
			if (!instance || !metatype) continue

			const prototype = Object.getPrototypeOf(instance) as Record<string, unknown>

			for (const name of Object.getOwnPropertyNames(prototype)) {
				const handler = prototype[name]

				if (name === 'constructor' || typeof handler !== 'function') continue
				if (Reflect.getMetadata('path', handler) === undefined) continue

				inspected += 1

				const id = `${metatype.name}.${name}`
				const targets = [handler, metatype]

				if (reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, targets)) publicRoutes.push(id)
				else if (!reflector.getAllAndOverride<string[]>(ROLES_KEY, targets)?.length) open.push(id)
			}
		}

		// Guards against the discovery silently finding nothing.
		expect(inspected).toBeGreaterThan(80)
		expect(open.sort()).toEqual([...ANY_SIGNED_IN_USER].sort())
		expect(publicRoutes.sort()).toEqual([...PUBLIC_ROUTES].sort())
	})

	it('refuses a signed in caller who sends no session id on any kind of guarded route', async () => {
		await resetState(t.prisma)
		const { token } = await createUser(t.prisma, UserRole.ADMIN)

		for (const path of [
			'/api/v1/auth/me',
			'/api/v1/auth/sessions',
			'/api/v1/users',
			'/api/v1/projects',
		])
			await t.http().get(path).set(authHeaders(token)).expect(401)
	})
})
