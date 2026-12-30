import type { PathPreset } from '../components/admin/index'

// The public routes of apps/client; Settings stores one Metadata row per route.
export const PAGE_ROUTES: readonly PathPreset[] = [
	{ key: '/', label: 'Home (/)' },
	{ key: '/about', label: 'About (/about)' },
	{ key: '/projects', label: 'Projects (/projects)' },
	{ key: '/projects/[slug]', label: 'Project detail (/projects/[slug])' },
	{ key: '/experience', label: 'Experience (/experience)' },
	{ key: '/education', label: 'Education (/education)' },
	{ key: '/services', label: 'Services (/services)' },
	{ key: '/resume', label: 'Resume (/resume)' },
	{ key: '/contact', label: 'Contact (/contact)' },
]

export const SEO_TITLE_LIMIT = 60

export const SEO_DESCRIPTION_LIMIT = 160
