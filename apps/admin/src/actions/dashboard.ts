import { adminFetch } from 'lib/api-client'

export const dashboardActions = {
	projects: <T>(signal?: AbortSignal) => adminFetch<T>('/api/v1/projects?limit=1', { signal }),
	publishedProjects: <T>(signal?: AbortSignal) =>
		adminFetch<T>('/api/v1/projects?limit=1&isPublished=true', { signal }),
	drafts: <T>(path: string, signal?: AbortSignal) => adminFetch<T>(`${path}&limit=1`, { signal }),
	recentContacts: <T>(signal?: AbortSignal) =>
		adminFetch<T>('/api/v1/contacts?limit=5', { signal }),
	media: <T>(signal?: AbortSignal) => adminFetch<T>('/api/v1/media?limit=1', { signal }),
	count: <T>(path: string, signal?: AbortSignal) => adminFetch<T>(path, { signal }),
	recentAudits: <T>(signal?: AbortSignal) =>
		adminFetch<T>('/api/v1/audit-logs?limit=100', { signal }),
}
