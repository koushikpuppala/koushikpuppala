import type { RecordKind, RecordViewConfig, SearchRecord } from 'types/components/admin'
import { accessRulesActions } from 'actions/access-rules'
import { educationActions } from 'actions/education'
import { experienceActions } from 'actions/experience'
import { projectsActions } from 'actions/projects'
import { servicesActions } from 'actions/services'
import { socialsActions } from 'actions/socials'
import { usersActions } from 'actions/users'

const text = (record: SearchRecord, ...keys: string[]): string => {
	for (const key of keys) {
		const value = record[key]

		if (typeof value === 'string' && value.trim()) return value.trim()
	}

	return ''
}

const join = (...parts: string[]) => parts.filter(Boolean).join(' · ')

const PUBLISH: RecordViewConfig['fields'] = [
	{ label: 'Published', key: 'isPublished', type: 'bool' },
	{ label: 'Order', key: 'sortOrder', type: 'text' },
	{ label: 'Created', key: 'createdAt', type: 'datetime' },
	{ label: 'Updated', key: 'updatedAt', type: 'datetime' },
]

export const RECORD_VIEWS: Record<RecordKind, RecordViewConfig> = {
	projects: {
		subject: 'project',
		listHref: '/content/projects',
		listLabel: 'Back to projects',
		editHref: id => `/content/projects/${id}`,
		get: id => projectsActions.get(id),
		remove: projectsActions.remove,
		title: record => text(record, 'title'),
		subtitle: record => text(record, 'subtitle'),
		fields: [
			{ label: 'Thumbnail', key: 'thumbnail.url', type: 'image' },
			{ label: 'Slug', key: 'slug', type: 'text' },
			{ label: 'Category', key: 'category', type: 'text' },
			{ label: 'Type', key: 'projectType', type: 'text' },
			{ label: 'Year', key: 'year', type: 'text' },
			{ label: 'Role', key: 'role', type: 'text' },
			{ label: 'Status', key: 'status', type: 'badge' },
			{ label: 'Featured', key: 'featured', type: 'bool' },
			{ label: 'Summary', key: 'shortDescription', type: 'longtext', wide: true },
			{ label: 'Description', key: 'descriptions', type: 'list', wide: true },
			{ label: 'Case study', key: 'caseStudy', type: 'longtext', wide: true },
			{ label: 'Technologies', key: 'technologies', type: 'tags', wide: true },
			{ label: 'Tags', key: 'tags', type: 'tags', wide: true },
			{ label: 'Live site', key: 'liveUrl', type: 'link' },
			{ label: 'Source code', key: 'github', type: 'link' },
			{ label: 'Started', key: 'startDate', type: 'date' },
			{ label: 'Ended', key: 'endDate', type: 'date' },
			...PUBLISH,
		],
	},
	experience: {
		subject: 'experience',
		listHref: '/content/experience',
		listLabel: 'Back to experience',
		editHref: id => `/content/experience/${id}`,
		get: id => experienceActions.get(id),
		remove: experienceActions.remove,
		title: record => text(record, 'title'),
		subtitle: record => text(record, 'organization'),
		fields: [
			{ label: 'Logo', key: 'logo.url', type: 'image' },
			{ label: 'Organization', key: 'organization', type: 'text' },
			{ label: 'Location', key: 'location', type: 'text' },
			{ label: 'Employment', key: 'employmentType', type: 'badge' },
			{ label: 'Started', key: 'startDate', type: 'date' },
			{ label: 'Ended', key: 'endDate', type: 'date' },
			{ label: 'Current role', key: 'isCurrent', type: 'bool' },
			{ label: 'Featured', key: 'featured', type: 'bool' },
			{ label: 'Website', key: 'website', type: 'link' },
			{ label: 'Description', key: 'description', type: 'list', wide: true },
			{ label: 'Achievements', key: 'achievements', type: 'list', wide: true },
			{ label: 'Technologies', key: 'technologies', type: 'tags', wide: true },
			...PUBLISH,
		],
	},
	education: {
		subject: 'education entry',
		listHref: '/content/education',
		listLabel: 'Back to education',
		editHref: id => `/content/education/${id}`,
		get: id => educationActions.get(id),
		remove: educationActions.remove,
		title: record => text(record, 'degree'),
		subtitle: record => join(text(record, 'university'), text(record, 'fieldOfStudy')),
		fields: [
			{ label: 'Logo', key: 'logo.url', type: 'image' },
			{ label: 'University', key: 'university', type: 'text' },
			{ label: 'Field of study', key: 'fieldOfStudy', type: 'text' },
			{ label: 'Location', key: 'location', type: 'text' },
			{ label: 'Started', key: 'startDate', type: 'date' },
			{ label: 'Ended', key: 'endDate', type: 'date' },
			{ label: 'Expected', key: 'expectedDate', type: 'date' },
			{ label: 'Ongoing', key: 'isCurrent', type: 'bool' },
			{ label: 'Website', key: 'website', type: 'link' },
			{ label: 'Description', key: 'description', type: 'list', wide: true },
			{ label: 'Achievements', key: 'achievements', type: 'list', wide: true },
			{ label: 'Focus areas', key: 'focusAreas', type: 'tags', wide: true },
			...PUBLISH,
		],
	},
	services: {
		subject: 'skill',
		listHref: '/content/services',
		listLabel: 'Back to skills',
		editHref: id => `/content/services?edit=${id}`,
		get: id => servicesActions.get(id),
		remove: servicesActions.remove,
		title: record => text(record, 'title'),
		subtitle: record => text(record, 'subtitle'),
		fields: [
			{ label: 'Image', key: 'image.url', type: 'image' },
			{ label: 'Icon', key: 'icon', type: 'text' },
			{ label: 'Description', key: 'description', type: 'longtext', wide: true },
			{ label: 'Features', key: 'features', type: 'list', wide: true },
			...PUBLISH,
		],
	},
	social: {
		subject: 'social link',
		listHref: '/content/social',
		listLabel: 'Back to social channels',
		editHref: id => `/content/social?edit=${id}`,
		get: id => socialsActions.get(id),
		remove: socialsActions.remove,
		title: record => text(record, 'label', 'platform'),
		subtitle: record => text(record, 'url'),
		fields: [
			{ label: 'Platform', key: 'platform', type: 'badge' },
			{ label: 'Label', key: 'label', type: 'text' },
			{ label: 'Handle', key: 'handle', type: 'text' },
			{ label: 'Link', key: 'url', type: 'link' },
			{ label: 'Icon', key: 'icon', type: 'text' },
			{ label: 'Featured', key: 'featured', type: 'bool' },
			{ label: 'Visible', key: 'isVisible', type: 'bool' },
			{ label: 'Order', key: 'sortOrder', type: 'text' },
			{ label: 'Created', key: 'createdAt', type: 'datetime' },
			{ label: 'Updated', key: 'updatedAt', type: 'datetime' },
		],
	},
	users: {
		subject: 'user',
		listHref: '/users',
		listLabel: 'Back to users',
		editHref: id => `/users?edit=${id}`,
		get: id => usersActions.get<SearchRecord>(id),
		remove: usersActions.remove,
		title: record => text(record, 'name', 'email'),
		subtitle: record => text(record, 'email'),
		fields: [
			{ label: 'Name', key: 'name', type: 'text' },
			{ label: 'Email', key: 'email', type: 'text' },
			{ label: 'Role', key: 'role', type: 'badge' },
			{ label: 'Status', key: 'status', type: 'badge' },
			{ label: 'Joined', key: 'createdAt', type: 'datetime' },
		],
	},
	'access-rules': {
		subject: 'access rule',
		listHref: '/access-rules',
		listLabel: 'Back to access rules',
		editHref: id => `/access-rules?edit=${id}`,
		get: id => accessRulesActions.get(id),
		remove: accessRulesActions.remove,
		title: record => text(record, 'value'),
		subtitle: record => join(text(record, 'action'), text(record, 'type')),
		fields: [
			{ label: 'Match by', key: 'type', type: 'badge' },
			{ label: 'Value', key: 'value', type: 'text' },
			{ label: 'Action', key: 'action', type: 'badge' },
			{ label: 'Only for paths', key: 'pathPattern', type: 'text' },
			{ label: 'Priority', key: 'priority', type: 'text' },
			{ label: 'Enabled', key: 'enabled', type: 'bool' },
			{ label: 'Exceptions', key: 'exceptIps', type: 'tags', wide: true },
			{ label: 'Note', key: 'note', type: 'longtext', wide: true },
			{ label: 'Created', key: 'createdAt', type: 'datetime' },
			{ label: 'Updated', key: 'updatedAt', type: 'datetime' },
		],
	},
}

export const isRecordKind = (value: string): value is RecordKind => value in RECORD_VIEWS
