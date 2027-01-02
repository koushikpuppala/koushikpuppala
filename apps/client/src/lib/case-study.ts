import type { CaseStudyBlock } from 'types/components/client'

const HEADING = /^#{1,3}\s+/

// A line starting with "## " is a section heading; every other non-empty line is a paragraph.
export const parseCaseStudy = (text?: string | null): CaseStudyBlock[] =>
	(text ?? '')
		.split('\n')
		.map(line => line.trim())
		.filter(Boolean)
		.map((line, position) => {
			const heading = HEADING.test(line)
			const body = heading ? line.replace(HEADING, '') : line

			return {
				key: `${position}-${body.slice(0, 24)}`,
				kind: heading ? ('heading' as const) : ('text' as const),
				text: body,
			}
		})
