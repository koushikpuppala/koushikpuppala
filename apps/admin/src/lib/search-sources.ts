import type { SearchRecord, SearchSource } from 'types/components/admin'
import {
	BookOpen,
	Briefcase,
	FolderKanban,
	Image,
	Inbox,
	Share2,
	ShieldCheck,
	Users,
	Wrench,
} from 'components/icons'
import { viewPath } from 'lib/view-path'
import { contactsActions } from 'actions/contacts'
import { educationActions } from 'actions/education'
import { experienceActions } from 'actions/experience'
import { mediaActions } from 'actions/media'
import { projectsActions } from 'actions/projects'
import { servicesActions } from 'actions/services'
import { socialsActions } from 'actions/socials'
import { usersActions } from 'actions/users'
import { accessRulesActions } from 'actions/access-rules'

const text = (record: SearchRecord, ...keys: string[]): string => {
	for (const key of keys) {
		const value = record[key]

		if (typeof value === 'string' && value.trim()) return value.trim()
	}

	return ''
}

const join = (...parts: string[]) => parts.filter(Boolean).join(' · ')

// Every list below searches in the API, so a result is always a real record. `editHref` is a page for
// projects, experience and education, and a dialog opened by `?edit=` for the rest; records that are only
// read (messages, media) have none and open their list filtered to the match instead.
export const SEARCH_SOURCES: SearchSource[] = [
	{
		id: 'projects',
		label: 'Project',
		icon: FolderKanban,
		listHref: '/content/projects',
		viewHref: id => viewPath('projects', id),
		editHref: id => `/content/projects/${id}`,
		list: (query, signal) => projectsActions.list(query, signal),
		remove: projectsActions.remove,
		describe: item => ({ title: text(item, 'title'), subtitle: text(item, 'subtitle', 'slug') }),
	},
	{
		id: 'experience',
		label: 'Experience',
		icon: Briefcase,
		listHref: '/content/experience',
		viewHref: id => viewPath('experience', id),
		editHref: id => `/content/experience/${id}`,
		list: (query, signal) => experienceActions.list(query, signal),
		remove: experienceActions.remove,
		describe: item => ({
			title: text(item, 'title'),
			subtitle: text(item, 'organization'),
		}),
	},
	{
		id: 'education',
		label: 'Education',
		icon: BookOpen,
		listHref: '/content/education',
		viewHref: id => viewPath('education', id),
		editHref: id => `/content/education/${id}`,
		list: (query, signal) => educationActions.list(query, signal),
		remove: educationActions.remove,
		describe: item => ({
			title: text(item, 'degree'),
			subtitle: join(text(item, 'university'), text(item, 'fieldOfStudy')),
		}),
	},
	{
		id: 'services',
		label: 'Skill',
		icon: Wrench,
		listHref: '/content/services',
		viewHref: id => viewPath('services', id),
		editHref: id => `/content/services?edit=${id}`,
		list: (query, signal) => servicesActions.list(query, signal),
		remove: servicesActions.remove,
		describe: item => ({ title: text(item, 'title'), subtitle: text(item, 'subtitle') }),
	},
	{
		id: 'social',
		label: 'Social',
		icon: Share2,
		listHref: '/content/social',
		viewHref: id => viewPath('social', id),
		editHref: id => `/content/social?edit=${id}`,
		list: (query, signal) => socialsActions.list(query, signal),
		remove: socialsActions.remove,
		describe: item => ({
			title: text(item, 'label', 'platform'),
			subtitle: text(item, 'url'),
		}),
	},
	{
		id: 'messages',
		label: 'Message',
		icon: Inbox,
		listHref: '/messages',
		list: (query, signal) => contactsActions.list<SearchRecord>(query, signal),
		remove: contactsActions.remove,
		describe: item => ({
			title: text(item, 'subject'),
			subtitle: join(text(item, 'name'), text(item, 'email')),
		}),
	},
	{
		id: 'users',
		label: 'User',
		icon: Users,
		listHref: '/users',
		viewHref: id => viewPath('users', id),
		editHref: id => `/users?edit=${id}`,
		list: (query, signal) => usersActions.list<SearchRecord>(query, signal),
		remove: usersActions.remove,
		describe: item => ({
			title: text(item, 'name', 'displayName', 'email'),
			subtitle: text(item, 'email'),
		}),
	},
	{
		id: 'access-rules',
		label: 'Access rule',
		icon: ShieldCheck,
		listHref: '/access-rules',
		viewHref: id => viewPath('access-rules', id),
		editHref: id => `/access-rules?edit=${id}`,
		list: (query, signal) => accessRulesActions.list(query, signal),
		remove: accessRulesActions.remove,
		describe: item => ({
			title: text(item, 'value'),
			subtitle: join(text(item, 'action'), text(item, 'type')),
		}),
	},
	{
		id: 'media',
		label: 'Media',
		icon: Image,
		listHref: '/media',
		list: (query, signal) => mediaActions.list<SearchRecord>(query, signal),
		remove: mediaActions.remove,
		describe: item => ({
			title: text(item, 'originalName', 'fileName'),
			subtitle: text(item, 'mimeType'),
		}),
	},
]

// A result opens its view page; kinds with no view page (messages, media) open their list filtered to the match.
export const openHref = (source: SearchSource, id: string, title: string): string =>
	source.viewHref?.(id) ?? `${source.listHref}?search=${encodeURIComponent(title)}`
