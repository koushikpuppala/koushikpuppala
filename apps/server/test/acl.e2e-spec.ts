import { AclService } from 'modules/acl/acl.service'
import { AuditAction, UserRole } from '@repo/prisma'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bootApp, createUser, resetState, type TestApp } from './helpers'

const BASE = '/api/v1/acl-rules'

describe('ACL rules (e2e)', () => {
	let t: TestApp
	let admin: Awaited<ReturnType<typeof createUser>>

	beforeAll(async () => {
		t = await bootApp()
	})
	afterAll(() => t.app.close())

	beforeEach(async () => {
		await resetState(t.db)
		await t.app.get(AclService).reload()
		admin = await createUser(t.db, UserRole.ADMIN)
	})

	const createRule = (body: Record<string, unknown>) =>
		t.http().post(BASE).set(admin.auth).send(body)

	const visible = (headers: Record<string, string> = {}) =>
		t.http().get('/api/v1/socials/visible').set(headers)

	describe('access', () => {
		it('lets an admin manage rules and refuses everyone else', async () => {
			const editor = await createUser(t.db, UserRole.EDITOR)

			await t.http().get(BASE).expect(401)
			await t.http().get(BASE).set(editor.auth).expect(403)
			await t
				.http()
				.post(BASE)
				.set(editor.auth)
				.send({ type: 'USER_AGENT', value: 'badbot', action: 'BLOCK' })
				.expect(403)

			await t.http().get(BASE).set(admin.auth).expect(200)
		})

		it('lists rules with search, filters and paging', async () => {
			await createRule({ type: 'USER_AGENT', value: 'badbot', action: 'BLOCK' }).expect(201)
			await createRule({ type: 'CIDR', value: '203.0.113.0/24', action: 'BLOCK' }).expect(201)

			const all = await t.http().get(BASE).set(admin.auth).expect(200)
			expect(all.body.result.pagination.total).toBe(2)

			const agents = await t.http().get(BASE).query({ type: 'USER_AGENT' }).set(admin.auth)
			expect(agents.body.result.items.map((rule: { value: string }) => rule.value)).toEqual([
				'badbot',
			])

			const found = await t.http().get(BASE).query({ search: '203.0' }).set(admin.auth)
			expect(found.body.result.items).toHaveLength(1)

			await t.http().get(BASE).query({ sortBy: 'secret' }).set(admin.auth).expect(400)
		})
	})

	describe('blocking', () => {
		it('refuses a request whose user agent matches a block rule, but not the health check', async () => {
			await createRule({ type: 'USER_AGENT', value: 'badbot', action: 'BLOCK' }).expect(201)

			await visible({ 'User-Agent': 'BadBot/2.0' }).expect(403)
			await visible({ 'User-Agent': 'Mozilla/5.0' }).expect(200)
			await t.http().get('/api/health').set({ 'User-Agent': 'BadBot/2.0' }).expect(200)
		})

		it('refuses an address inside a blocked CIDR block, and honours exceptions', async () => {
			await createRule({
				type: 'CIDR',
				value: '203.0.113.0/24',
				action: 'BLOCK',
				exceptIps: ['203.0.113.50'],
			}).expect(201)

			await visible({ 'X-Forwarded-For': '203.0.113.9' }).expect(403)
			await visible({ 'X-Forwarded-For': '203.0.113.50' }).expect(200)
			await visible({ 'X-Forwarded-For': '198.51.100.9' }).expect(200)
		})

		it('limits a rule to its path pattern', async () => {
			await createRule({
				type: 'IP',
				value: '203.0.113.9',
				action: 'BLOCK',
				pathPattern: '/api/v1/socials*',
			}).expect(201)

			await visible({ 'X-Forwarded-For': '203.0.113.9' }).expect(403)
			await t
				.http()
				.get('/api/v1/home/published')
				.set({ 'X-Forwarded-For': '203.0.113.9' })
				.expect(200)
		})

		it('ignores a disabled rule and applies a change at once', async () => {
			const created = await createRule({
				type: 'USER_AGENT',
				value: 'badbot',
				action: 'BLOCK',
				enabled: false,
			}).expect(201)

			await visible({ 'User-Agent': 'badbot' }).expect(200)

			const id = created.body.result.id as string

			await t.http().patch(`${BASE}/${id}`).set(admin.auth).send({ enabled: true }).expect(200)
			await visible({ 'User-Agent': 'badbot' }).expect(403)

			await t.http().delete(`${BASE}/${id}`).set(admin.auth).expect(200)
			await visible({ 'User-Agent': 'badbot' }).expect(200)
		})

		it('lets a higher priority allow rule override a block', async () => {
			await createRule({ type: 'CIDR', value: '203.0.113.0/24', action: 'BLOCK', priority: 1 })
			await createRule({ type: 'IP', value: '203.0.113.9', action: 'ALLOW', priority: 5 })

			await visible({ 'X-Forwarded-For': '203.0.113.9' }).expect(200)
			await visible({ 'X-Forwarded-For': '203.0.113.10' }).expect(403)
		})
	})

	describe('writes', () => {
		it('rejects a rule whose value does not fit its type', async () => {
			await createRule({ type: 'IP', value: '999.1.1.1', action: 'BLOCK' }).expect(400)
			await createRule({ type: 'CIDR', value: '10.0.0.0/40', action: 'BLOCK' }).expect(400)
			await createRule({
				type: 'USER_AGENT',
				value: 'x',
				action: 'BLOCK',
				pathPattern: 'no-slash',
			}).expect(400)
			await createRule({ type: 'IP', value: '10.0.0.1', action: 'BLOCK', extra: true }).expect(400)
		})

		it('refuses a rule that would block the admin making the change', async () => {
			await createRule({ type: 'CIDR', value: '127.0.0.0/8', action: 'BLOCK' }).expect(409)
			await createRule({ type: 'USER_AGENT', value: 'admin-browser', action: 'BLOCK' })
				.set('User-Agent', 'admin-browser/1.0')
				.expect(409)

			expect((await t.db.AclRule.aggregate(a => ({ count: a.count() }))).count).toBe(0)
		})

		it('refuses an update or a delete that would lock the admin out', async () => {
			const allow = await createRule({
				type: 'CIDR',
				value: '127.0.0.0/8',
				action: 'ALLOW',
				priority: 10,
			}).expect(201)
			await createRule({ type: 'CIDR', value: '127.0.0.0/8', action: 'BLOCK', priority: 1 }).expect(
				201,
			)

			await t.http().delete(`${BASE}/${allow.body.result.id}`).set(admin.auth).expect(409)
			await t
				.http()
				.patch(`${BASE}/${allow.body.result.id}`)
				.set(admin.auth)
				.send({ enabled: false })
				.expect(409)
		})

		it('records every change in the audit log', async () => {
			const created = await createRule({
				type: 'USER_AGENT',
				value: 'badbot',
				action: 'BLOCK',
			}).expect(201)
			const id = created.body.result.id as string

			await t.http().patch(`${BASE}/${id}`).set(admin.auth).send({ note: 'seen' }).expect(200)
			await t.http().delete(`${BASE}/${id}`).set(admin.auth).expect(200)

			const entries = await t.db.AuditLog.where({ entity: 'AclRule', entityId: id })
				.orderBy(log => log.createdAt.asc())
				.all()

			expect(entries.map(entry => entry.action)).toEqual([
				AuditAction.CREATE,
				AuditAction.UPDATE,
				AuditAction.DELETE,
			])
		})

		it('answers 404 for a rule that does not exist', async () => {
			await t.http().get(`${BASE}/00000000-0000-4000-8000-000000000000`).set(admin.auth).expect(404)
		})
	})
})
