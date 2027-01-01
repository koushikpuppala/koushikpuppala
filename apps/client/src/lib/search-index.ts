import type {
	SearchEntry,
	SearchEntryKind,
	SearchIndexSource,
	SearchTextPart,
} from 'types/components/client'

export const SEARCH_KIND_LABELS: Record<SearchEntryKind, string> = {
	project: 'Projects',
	experience: 'Experience',
	skill: 'Skills',
	education: 'Education',
}

const join = (...parts: (string | undefined | null)[]) => parts.filter(Boolean).join(' · ')

export const buildSearchIndex = ({
	projects,
	experiences,
	services,
	education,
}: SearchIndexSource): SearchEntry[] => [
	...projects.map((item): SearchEntry => ({
		id: item.id,
		kind: 'project',
		title: item.title,
		subtitle: item.subtitle,
		keywords: [
			item.role,
			item.category,
			item.shortDescription,
			...item.tags,
			...item.technologies,
			...item.descriptions,
		]
			.filter(Boolean)
			.join(' '),
		href: `/projects/${item.slug}`,
	})),
	...experiences.map((item): SearchEntry => ({
		id: item.id,
		kind: 'experience',
		title: item.title,
		subtitle: join(item.organization, item.location),
		keywords: [...item.technologies, ...item.description, ...item.achievements].join(' '),
		href: '/experience',
	})),
	...services.map((item): SearchEntry => ({
		id: item.id,
		kind: 'skill',
		title: item.title,
		subtitle: item.description,
		keywords: item.features.join(' '),
		href: '/services',
	})),
	...education.map((item): SearchEntry => ({
		id: item.id,
		kind: 'education',
		title: item.degree,
		subtitle: join(item.fieldOfStudy, item.university),
		keywords: [...item.focusAreas, ...item.description, ...item.achievements].join(' '),
		href: '/education',
	})),
]

const tokensOf = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean)

// Every word must appear somewhere in the entry. A hit in the title outranks one in the subtitle, and
// both outrank a hit in the longer keyword text.
const score = (entry: SearchEntry, tokens: string[]): number => {
	const title = entry.title.toLowerCase()
	const subtitle = entry.subtitle.toLowerCase()
	const keywords = entry.keywords.toLowerCase()
	let total = 0

	for (const token of tokens) {
		if (title.startsWith(token)) total += 6
		else if (title.includes(token)) total += 4
		else if (subtitle.includes(token)) total += 2
		else if (keywords.includes(token)) total += 1
		else return 0
	}

	return total
}

export const searchEntries = (
	entries: SearchEntry[],
	query: string,
	perKind = 5,
): SearchEntry[] => {
	const tokens = tokensOf(query)

	if (tokens.length === 0) return []

	const counts: Partial<Record<SearchEntryKind, number>> = {}

	return entries
		.map(entry => ({ entry, rank: score(entry, tokens) }))
		.filter(({ rank }) => rank > 0)
		.sort((a, b) => b.rank - a.rank)
		.map(({ entry }) => entry)
		.filter(entry => {
			const seen = (counts[entry.kind] ?? 0) + 1

			counts[entry.kind] = seen

			return seen <= perKind
		})
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Splits text into plain and matching parts so the palette can mark what was typed.
export const splitMatches = (text: string, query: string): SearchTextPart[] => {
	const tokens = tokensOf(query)

	if (tokens.length === 0 || !text) return [{ key: '0', text, match: false }]

	const pattern = new RegExp(`(${tokens.map(escapeRegExp).join('|')})`, 'gi')

	let offset = 0

	return text
		.split(pattern)
		.filter(Boolean)
		.map(part => {
			const key = String(offset)

			offset += part.length

			return { key, text: part, match: tokens.includes(part.toLowerCase()) }
		})
}
