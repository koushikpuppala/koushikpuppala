import { describe, expect, it } from 'vitest'
import { parseCaseStudy } from './case-study'

describe('parseCaseStudy', () => {
	it('turns ## lines into headings and keeps other lines as paragraphs', () => {
		const blocks = parseCaseStudy('## Context\nA first paragraph.\n\n## Decisions\nSecond.')

		expect(blocks.map(b => [b.kind, b.text])).toEqual([
			['heading', 'Context'],
			['text', 'A first paragraph.'],
			['heading', 'Decisions'],
			['text', 'Second.'],
		])
	})

	it('gives every block a distinct key and tolerates empty input', () => {
		const blocks = parseCaseStudy('Same\nSame')

		expect(new Set(blocks.map(b => b.key)).size).toBe(2)
		expect(parseCaseStudy(null)).toEqual([])
		expect(parseCaseStudy('  \n ')).toEqual([])
	})
})
