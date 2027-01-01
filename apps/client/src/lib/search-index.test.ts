// @vitest-environment node
import type { SearchEntry, SearchTextPart } from 'types/components/client'
import { describe, expect, it } from 'vitest'
import { buildSearchIndex, searchEntries, splitMatches } from 'lib/search-index'

const EXPENSEWISE: SearchEntry = {
	id: 'p1',
	kind: 'project',
	title: 'ExpenseWise',
	subtitle: 'Employee benefits platform',
	keywords: 'Node.js TypeScript TypeORM PostgreSQL payments',
	href: '/projects/expensewise',
}

const entries: SearchEntry[] = [
	EXPENSEWISE,
	{
		id: 'p2',
		kind: 'project',
		title: 'Portfolio',
		subtitle: 'Personal website',
		keywords: 'Next.js TypeScript',
		href: '/projects/portfolio',
	},
	{
		id: 'e1',
		kind: 'experience',
		title: 'Full Stack Developer',
		subtitle: 'Earnest Data Analytics · Noida, India',
		keywords: 'TypeScript Docker AWS',
		href: '/experience',
	},
	{
		id: 's1',
		kind: 'skill',
		title: 'Backend Development',
		subtitle: 'APIs and services',
		keywords: 'NestJS Express',
		href: '/services',
	},
]

const plain = (parts: SearchTextPart[]) => parts.map(({ text, match }) => ({ text, match }))

describe('searchEntries', () => {
	it('returns nothing for an empty query', () => {
		expect(searchEntries(entries, '   ')).toEqual([])
	})

	it('finds a project by a technology in its keywords', () => {
		expect(searchEntries(entries, 'typeorm').map(e => e.id)).toEqual(['p1'])
	})

	it('finds a role by its organization and a skill by its name', () => {
		expect(searchEntries(entries, 'earnest').map(e => e.id)).toEqual(['e1'])
		expect(searchEntries(entries, 'backend').map(e => e.id)).toEqual(['s1'])
	})

	it('requires every word to match somewhere in the entry', () => {
		expect(searchEntries(entries, 'expensewise postgresql').map(e => e.id)).toEqual(['p1'])
		expect(searchEntries(entries, 'expensewise docker')).toEqual([])
	})

	it('ranks a title hit above a keyword hit', () => {
		const ranked = searchEntries(entries, 'typescript').map(e => e.id)

		expect(ranked).toHaveLength(3)
		expect(searchEntries(entries, 'port')[0]?.id).toBe('p2')
	})

	it('limits the hits for each kind', () => {
		const many = Array.from({ length: 8 }, (_, i) => ({ ...EXPENSEWISE, id: `x${i}` }))

		expect(searchEntries(many, 'expensewise', 3)).toHaveLength(3)
	})
})

describe('splitMatches', () => {
	it('marks each typed word, ignoring case', () => {
		expect(plain(splitMatches('Full Stack Developer', 'stack dev'))).toEqual([
			{ text: 'Full ', match: false },
			{ text: 'Stack', match: true },
			{ text: ' ', match: false },
			{ text: 'Dev', match: true },
			{ text: 'eloper', match: false },
		])
	})

	it('treats special characters as plain text', () => {
		expect(plain(splitMatches('Node.js (LTS)', '.js ('))).toEqual([
			{ text: 'Node', match: false },
			{ text: '.js', match: true },
			{ text: ' ', match: false },
			{ text: '(', match: true },
			{ text: 'LTS)', match: false },
		])
	})
})

describe('buildSearchIndex', () => {
	it('links each kind to its page and skips missing optional text', () => {
		const index = buildSearchIndex({
			projects: [
				{
					id: 'p',
					slug: 'demo',
					title: 'Demo',
					subtitle: 'A demo',
					category: 'Web',
					shortDescription: 'Short',
					descriptions: [],
					tags: [],
					technologies: ['Next.js'],
				},
			] as never,
			experiences: [],
			services: [],
			education: [],
		})

		expect(index).toHaveLength(1)
		expect(index[0]).toMatchObject({ kind: 'project', href: '/projects/demo' })
		expect(index[0]?.keywords).not.toContain('undefined')
	})
})
