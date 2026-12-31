import type { ContactListResult, FetchResult, HealthStatusData, ListResult } from 'types/api'
import type {
	ActivityDay,
	AuditSummary,
	FinishItem,
	FinishState,
	FreshnessItem,
	FreshnessProject,
	InboxMessage,
	ContactSummary,
	HealthSnapshot,
	ProjectTotals,
	RecentAudit,
	RecentContact,
	TitledRecord,
	TrafficSnapshot,
	UpdatedAtSource,
} from 'types/components/admin'
import { toItems } from 'actions/collection'
import { apiMetricsActions } from 'actions/api-metrics'
import { dashboardActions } from 'actions/dashboard'
import { homeActions } from 'actions/home'
import { aboutActions } from 'actions/about'
import { resumeActions } from 'actions/resume'
import { dayRanges } from 'lib/activity-days'
import type { MetricsStats } from 'types/api'

const UNEXPECTED = 'Unexpected response from the API.'

const fail = <T>(res: FetchResult<unknown>): FetchResult<T> => ({
	data: null,
	error: res.error ?? UNEXPECTED,
	statusCode: res.statusCode,
	aborted: res.aborted,
})

const pageTotal = (data: ListResult<unknown>): number | null =>
	Array.isArray(data) ? null : (data.pagination?.total ?? null)

export const loadProjects = async (signal: AbortSignal): Promise<FetchResult<ProjectTotals>> => {
	const [all, published] = await Promise.all([
		dashboardActions.projects<ListResult<unknown>>(signal),
		dashboardActions.publishedProjects<ListResult<unknown>>(signal),
	])

	if (!all.data || !published.data) return fail(all.data ? published : all)

	const total = pageTotal(all.data)
	const publishedTotal = pageTotal(published.data)

	if (total === null || publishedTotal === null) return fail(all)

	return { data: { total, published: publishedTotal }, error: null }
}

// Social links have no published flag: their on and off switch is `isVisible`, which the API filters by instead.
const DRAFT_PATHS = [
	'/api/v1/projects?isPublished=false',
	'/api/v1/experience?isPublished=false',
	'/api/v1/education?isPublished=false',
	'/api/v1/services?isPublished=false',
	'/api/v1/socials?isVisible=false',
]

export const loadDrafts = async (signal: AbortSignal): Promise<FetchResult<number>> => {
	const results = await Promise.all(
		DRAFT_PATHS.map(path => dashboardActions.drafts<ListResult<unknown>>(path, signal)),
	)
	const failed = results.find(res => !res.data)

	if (failed) return fail(failed)

	let total = 0

	for (const res of results) {
		const count = res.data ? pageTotal(res.data) : null

		if (count === null) return fail(res)
		total += count
	}

	return { data: total, error: null }
}

export const loadContacts = async (signal: AbortSignal): Promise<FetchResult<ContactSummary>> => {
	const res = await dashboardActions.recentContacts<ContactListResult<RecentContact>>(signal)

	if (!res.data) return fail(res)

	const total = pageTotal(res.data)
	const unread = Array.isArray(res.data) ? undefined : res.data.unreadCount

	if (total === null || unread === undefined) return fail(res)

	return { data: { total, unread, recent: toItems(res.data).slice(0, 5) }, error: null }
}

export const loadMedia = async (signal: AbortSignal): Promise<FetchResult<number>> => {
	const res = await dashboardActions.media<ListResult<unknown>>(signal)

	if (!res.data) return fail(res)

	const total = pageTotal(res.data)

	return total === null ? fail(res) : { data: total, error: null }
}

export const loadAudits = async (signal: AbortSignal): Promise<FetchResult<AuditSummary>> => {
	const res = await dashboardActions.recentAudits<ListResult<RecentAudit>>(signal)

	if (!res.data || res.count === undefined) return fail(res)

	return { data: { total: res.count, recent: toItems(res.data).slice(0, 8) }, error: null }
}

export const loadHealth = async (signal: AbortSignal): Promise<FetchResult<HealthSnapshot>> => {
	const res = await apiMetricsActions.health<HealthStatusData>(signal)

	if (!res.data) return fail(res)

	return { data: { health: res.data, checkedAt: new Date() }, error: null }
}

const rangeQuery = (path: string, from: string, to: string) =>
	`${path}${path.includes('?') ? '&' : '?'}limit=1&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`

// The audit list reports its total in `count`, the message list in `pagination`.
const totalOf = (res: FetchResult<ListResult<unknown>>): number | null =>
	res.data ? (pageTotal(res.data) ?? res.count ?? null) : null

export const loadActivity = async (signal: AbortSignal): Promise<FetchResult<ActivityDay[]>> => {
	const ranges = dayRanges(new Date())
	const results = await Promise.all(
		ranges.map(async ({ from, to }) => ({
			audits: await dashboardActions.count<ListResult<unknown>>(
				rangeQuery('/api/v1/audit-logs', from, to),
				signal,
			),
			contacts: await dashboardActions.count<ListResult<unknown>>(
				rangeQuery('/api/v1/contacts', from, to),
				signal,
			),
		})),
	)
	const days: ActivityDay[] = []

	for (const [index, { audits, contacts }] of results.entries()) {
		// The audit log is ADMIN only, so a 403 leaves the chart with messages alone instead of failing it.
		const auditsClosed = audits.statusCode === 403

		if (!contacts.data) return fail(contacts)
		if (!audits.data && !auditsClosed) return fail(audits)

		const changes = auditsClosed ? null : totalOf(audits)
		const messages = totalOf(contacts)

		if ((changes === null && !auditsClosed) || messages === null) return fail(audits)

		const range = ranges[index]

		if (range) days.push({ date: range.date, label: range.label, changes, messages })
	}

	return { data: days, error: null }
}

export const loadInbox = async (signal: AbortSignal): Promise<FetchResult<InboxMessage[]>> => {
	// Oldest first, because the message that has waited longest is the one to answer next.
	const res = await dashboardActions.count<ListResult<InboxMessage>>(
		'/api/v1/contacts?status=UNREAD&limit=5&sortBy=createdAt&sortOrder=asc',
		signal,
	)

	if (!res.data) return fail(res)

	return { data: toItems(res.data).slice(0, 5), error: null }
}

const DRAFT_SOURCES = [
	{
		path: '/api/v1/projects?isPublished=false',
		href: '/content/projects',
		noun: 'Project',
		title: 'title',
	},
	{
		path: '/api/v1/experience?isPublished=false',
		href: '/content/experience',
		noun: 'Experience',
		title: 'title',
	},
	{
		path: '/api/v1/education?isPublished=false',
		href: '/content/education',
		noun: 'Education',
		title: 'degree',
	},
	{
		path: '/api/v1/services?isPublished=false',
		href: '/content/services',
		noun: 'Skill',
		title: 'title',
	},
	{
		path: '/api/v1/socials?isVisible=false',
		href: '/content/social',
		noun: 'Social link',
		title: 'platform',
	},
] as const

const EMPTY_SOURCES = [
	{
		path: '/api/v1/projects?isPublished=true',
		href: '/content/projects',
		ask: 'Publish your first project',
	},
	{
		path: '/api/v1/experience?isPublished=true',
		href: '/content/experience',
		ask: 'Add your work experience',
	},
	{
		path: '/api/v1/education?isPublished=true',
		href: '/content/education',
		ask: 'Add your education',
	},
	{
		path: '/api/v1/services?isPublished=true',
		href: '/content/services',
		ask: 'Add your first skill',
	},
	{ path: '/api/v1/socials?isVisible=true', href: '/content/social', ask: 'Add a social link' },
] as const

const SHOWN = 6

export const loadFinish = async (signal: AbortSignal): Promise<FetchResult<FinishState>> => {
	const [drafts, published, home, about, resume] = await Promise.all([
		Promise.all(
			DRAFT_SOURCES.map(source =>
				dashboardActions.count<ListResult<TitledRecord>>(`${source.path}&limit=5`, signal),
			),
		),
		Promise.all(
			EMPTY_SOURCES.map(source =>
				dashboardActions.count<ListResult<unknown>>(`${source.path}&limit=1`, signal),
			),
		),
		homeActions.get(),
		aboutActions.get(),
		resumeActions.get(),
	])
	const failed = [...drafts, ...published, home, about, resume].find(res => res.error)

	if (failed) return fail(failed)

	const items: FinishItem[] = []
	let draftTotal = 0

	for (const [index, source] of DRAFT_SOURCES.entries()) {
		const res = drafts[index]
		const list = res?.data

		if (!list) return fail(res as FetchResult<unknown>)

		draftTotal += pageTotal(list) ?? 0

		for (const item of toItems(list)) {
			items.push({
				id: `draft-${source.noun}-${item.id}`,
				label: String(item[source.title] ?? source.noun),
				detail: `Draft ${source.noun.toLowerCase()}`,
				href: `${source.href}?edit=${item.id}`,
				tone: 'draft',
			})
		}
	}

	const gaps: FinishItem[] = []

	for (const [label, record, href] of [
		['home page', home.data, '/content/home'],
		['about page', about.data, '/content/about'],
		['resume', resume.data, '/content/resume'],
	] as const) {
		if (!record?.isPublished)
			gaps.push({
				id: `empty-${label}`,
				label: `Publish your ${label}`,
				detail: record ? 'Saved but not published' : 'Nothing written yet',
				href,
				tone: 'empty',
			})
	}

	for (const [index, source] of EMPTY_SOURCES.entries()) {
		const res = published[index]

		if (res?.data && (pageTotal(res.data) ?? 0) === 0)
			gaps.push({
				id: `empty-${source.href}`,
				label: source.ask,
				detail: 'Nothing published yet',
				href: `${source.href}?new=1`,
				tone: 'empty',
			})
	}

	const all = [...gaps, ...items]

	return {
		data: { items: all.slice(0, SHOWN), more: Math.max(0, draftTotal + gaps.length - SHOWN) },
		error: null,
	}
}

export const loadFreshness = async (signal: AbortSignal): Promise<FetchResult<FreshnessItem[]>> => {
	const [home, about, resume, oldest] = await Promise.all([
		homeActions.get(),
		aboutActions.get(),
		resumeActions.get(),
		dashboardActions.count<ListResult<FreshnessProject>>(
			'/api/v1/projects?isPublished=true&limit=1&sortBy=updatedAt&sortOrder=asc',
			signal,
		),
	])
	const failed = [home, about, resume, oldest].find(res => res.error)

	if (failed) return fail(failed)

	const updated = (value: UpdatedAtSource) => (value?.updatedAt ? String(value.updatedAt) : null)
	const items: FreshnessItem[] = [
		{ id: 'home', label: 'Home page', href: '/content/home', updatedAt: updated(home.data) },
		{ id: 'about', label: 'About page', href: '/content/about', updatedAt: updated(about.data) },
		{ id: 'resume', label: 'Resume', href: '/content/resume', updatedAt: updated(resume.data) },
	]
	const project = oldest.data ? toItems(oldest.data)[0] : undefined

	if (project)
		items.push({
			id: 'project',
			label: project.title,
			href: `/content/projects?edit=${project.id}`,
			updatedAt: project.updatedAt ?? null,
		})

	return { data: items, error: null }
}

export const loadTraffic = async (signal: AbortSignal): Promise<FetchResult<TrafficSnapshot>> => {
	const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
	const [stats, recent] = await Promise.all([
		apiMetricsActions.stats<MetricsStats>(signal),
		dashboardActions.count<ListResult<unknown>>(
			`/api/v1/api-metrics?limit=1&from=${encodeURIComponent(since)}`,
			signal,
		),
	])

	if (!stats.data) return fail(stats)
	if (!recent.data) return fail(recent)

	const last24h = totalOf(recent)

	if (last24h === null) return fail(recent)

	const { totalRequests: total, statusBreakdown, avgDurationMs } = stats.data
	const errors = statusBreakdown['4xx'] + statusBreakdown['5xx']

	return {
		data: {
			last24h,
			total,
			errorRate: total === 0 ? 0 : Math.round((errors / total) * 1000) / 10,
			avgMs: avgDurationMs,
		},
		error: null,
	}
}
