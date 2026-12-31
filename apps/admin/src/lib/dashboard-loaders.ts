import type { ContactListResult, FetchResult, HealthStatusData, ListResult } from 'types/api'
import type {
	ActivityDay,
	AuditSummary,
	CompletenessSection,
	ContactSummary,
	HealthSnapshot,
	ProjectTotals,
	RecentAudit,
	RecentContact,
	SiteSnapshot,
} from 'types/components/admin'
import { toItems } from 'actions/collection'
import { apiMetricsActions } from 'actions/api-metrics'
import { dashboardActions } from 'actions/dashboard'
import { homeActions } from 'actions/home'
import { aboutActions } from 'actions/about'
import { resumeActions } from 'actions/resume'
import { dayRanges } from 'lib/activity-days'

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

	return { data: { total: res.count, recent: toItems(res.data).slice(0, 5) }, error: null }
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

export const loadSite = async (): Promise<FetchResult<SiteSnapshot | null>> => {
	const res = await homeActions.get()

	if (res.error) return { data: null, error: res.error, statusCode: res.statusCode }

	const home = res.data

	if (!home) return { data: null, error: null }

	return {
		data: {
			title: home.title,
			subtitle: home.subtitles?.[0] ?? '',
			imageUrl: home.profileImage?.url ?? home.profileImageUrl ?? null,
			updatedAt: home.updatedAt ? String(home.updatedAt) : null,
		},
		error: null,
	}
}

const SECTION_COUNTS = [
	{
		id: 'projects',
		label: 'Projects',
		href: '/content/projects',
		path: '/api/v1/projects?isPublished=true',
	},
	{
		id: 'experience',
		label: 'Experience',
		href: '/content/experience',
		path: '/api/v1/experience?isPublished=true',
	},
	{
		id: 'education',
		label: 'Education',
		href: '/content/education',
		path: '/api/v1/education?isPublished=true',
	},
	{
		id: 'services',
		label: 'Skills',
		href: '/content/services',
		path: '/api/v1/services?isPublished=true',
	},
	{
		id: 'social',
		label: 'Social links',
		href: '/content/social',
		path: '/api/v1/socials?isVisible=true',
	},
]

export const loadCompleteness = async (
	signal: AbortSignal,
): Promise<FetchResult<CompletenessSection[]>> => {
	const [home, about, resume, ...counts] = await Promise.all([
		homeActions.get(),
		aboutActions.get(),
		resumeActions.get(),
		...SECTION_COUNTS.map(section =>
			dashboardActions.count<ListResult<unknown>>(`${section.path}&limit=1`, signal),
		),
	])
	const failed = [home, about, resume, ...counts].find(res => res.error)

	if (failed) return fail(failed)

	const sections: CompletenessSection[] = [
		{
			id: 'home',
			label: 'Home page',
			href: '/content/home',
			done: Boolean(home.data?.isPublished),
		},
		{
			id: 'about',
			label: 'About page',
			href: '/content/about',
			done: Boolean(about.data?.isPublished),
		},
		{
			id: 'resume',
			label: 'Resume',
			href: '/content/resume',
			done: Boolean(resume.data?.isPublished),
		},
	]

	for (const [index, section] of SECTION_COUNTS.entries()) {
		const count = counts[index]

		sections.push({
			id: section.id,
			label: section.label,
			href: section.href,
			done: (count?.data ? (pageTotal(count.data) ?? 0) : 0) > 0,
		})
	}

	return { data: sections, error: null }
}

export const loadSince = async (signal: AbortSignal): Promise<FetchResult<string | null>> => {
	const res = await dashboardActions.count<ListResult<RecentAudit>>(
		'/api/v1/audit-logs?limit=1&sortBy=createdAt&sortOrder=asc',
		signal,
	)

	if (!res.data) return fail(res)

	return { data: toItems(res.data)[0]?.createdAt ?? null, error: null }
}
