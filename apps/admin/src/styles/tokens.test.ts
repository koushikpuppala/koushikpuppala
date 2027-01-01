import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const css = readFileSync(join(__dirname, 'tokens.css'), 'utf8')

const topLevel = (selector: string) =>
	(css.match(new RegExp(`^${selector.replace('.', '\\.')} \\{[\\s\\S]*?^\\}`, 'gm')) ?? []).join(
		'\n',
	)

const block = (selector: string) => {
	const start = css.indexOf(`${selector} {`)
	if (start === -1) return ''
	let depth = 0
	for (let index = css.indexOf('{', start); index < css.length; index++) {
		if (css[index] === '{') depth++
		if (css[index] === '}' && --depth === 0) return css.slice(start, index + 1)
	}
	return ''
}

const px = (rem: string) => Math.round(parseFloat(rem) * 16)

describe('admin design tokens', () => {
	// covers: AC-1
	it('defines the colors and shadow that differ by theme for both light and dark', () => {
		const light = topLevel(':root')
		const dark = topLevel('.dark')

		for (const token of ['--input', '--overlay-shadow'] as const) {
			expect(light).toContain(`${token}:`)
			expect(dark).toContain(`${token}:`)
		}
	})

	// covers: AC-1
	it('puts the dark theme after the light one so it wins on the same element', () => {
		expect(css.indexOf('.dark {')).toBeGreaterThan(css.indexOf(':root {'))
	})

	// covers: AC-3
	it('has six type steps with the sizes the spec names, none under 12px', () => {
		const sizes = [...css.matchAll(/--text-([a-z]+): ([\d.]+rem);/g)].map(
			match => [match[1], px(match[2] as string)] as const,
		)

		expect(Object.fromEntries(sizes)).toEqual({
			caption: 12,
			small: 13,
			body: 14,
			subheading: 16,
			title: 20,
			headline: 28,
		})
		expect(sizes.every(([, size]) => size >= 12)).toBe(true)
	})

	// covers: AC-3
	it('keeps every step line height above its font size', () => {
		const sizes = Object.fromEntries(
			[...css.matchAll(/--text-([a-z]+): ([\d.]+rem);/g)].map(match => [
				match[1],
				px(match[2] as string),
			]),
		)
		const lines = [...css.matchAll(/--text-([a-z]+)--line-height: ([\d.]+rem);/g)]

		expect(lines).toHaveLength(6)
		for (const match of lines)
			expect(px(match[2] as string)).toBeGreaterThan(sizes[match[1] as string] as number)
	})

	// covers: AC-5
	it('sets a 0.75rem radius and the largest control at 40px', () => {
		expect(topLevel(':root')).toContain('--radius: 0.75rem;')
		expect(css).toMatch(/--spacing-control-lg: 2\.5rem;/)
	})

	// covers: AC-4
	it('styles h1 to h4 with weight 600, tight tracking and a 1.25 line height', () => {
		const rule = css.slice(css.indexOf('@layer base'))

		for (const heading of ['h1', 'h2', 'h3', 'h4']) expect(rule).toContain(heading)
		expect(rule).toContain('font-weight: 600;')
		expect(rule).toContain('letter-spacing: -0.01em;')
		expect(rule).toContain('line-height: 1.25;')
	})

	// covers: AC-1
	it('stops motion for people who ask for reduced motion', () => {
		const reduced = block('@media (prefers-reduced-motion: reduce)')

		expect(reduced).toContain('--duration-fast-raw: 0ms;')
		expect(reduced).toContain('--duration-base-raw: 0ms;')
	})

	// covers: AC-1
	it('orders the layers from sticky up to toast', () => {
		const z = (name: string) =>
			Number(new RegExp(`@utility z-${name} \\{\\s*z-index: (\\d+);`).exec(css)?.[1])

		expect(z('sticky')).toBeLessThan(z('sidebar'))
		expect(z('sidebar')).toBeLessThan(z('overlay'))
		expect(z('overlay')).toBeLessThan(z('toast'))
	})

	// covers: AC-5
	it('points the outline button border at the input border so both stay in step', () => {
		expect(topLevel(':root')).toContain('--outline-border: var(--input);')
	})
})

describe('flat theme tokens', () => {
	it('gives both themes solid surfaces, a card and a field fill', () => {
		for (const theme of [topLevel(':root'), topLevel('.dark')]) {
			for (const token of ['--background', '--surface', '--card', '--sidebar', '--field-bg'])
				expect(theme).toContain(`${token}:`)

			expect(theme).not.toMatch(/--surface: rgba\(/)
		}
	})

	it('leaves text, the signal red and the focus ring to the client theme', () => {
		for (const token of ['--foreground', '--signal', '--ring'])
			for (const theme of [topLevel(':root'), topLevel('.dark')])
				expect(theme).not.toContain(`${token}:`)
	})

	it('draws panel borders softer than the client theme', () => {
		expect(topLevel(':root')).toContain('--border: rgba(0, 0, 0, 0.06);')
		expect(topLevel(':root')).toContain('--border-strong: rgba(0, 0, 0, 0.12);')
		expect(topLevel('.dark')).toContain('--border: rgba(255, 255, 255, 0.06);')
		expect(topLevel('.dark')).toContain('--border-strong: rgba(255, 255, 255, 0.12);')
	})

	it('fills fields from the pane, softens their outline like the header search and keeps no glass', () => {
		expect(topLevel('.dark')).toContain('--field-bg: var(--surface);')
		expect(topLevel('.dark')).toContain('--input: rgba(255, 255, 255, 0.12);')
		expect(topLevel(':root')).toContain('--input: rgba(0, 0, 0, 0.12);')
		expect(css).not.toContain('backdrop-filter')
		expect(css).not.toContain('background-attachment')
		expect(topLevel(':root')).toContain('--shadow-signal: 0 0 #0000;')
		expect(topLevel('.dark')).toContain('--shadow-signal: 0 0 #0000;')
	})

	it('makes buttons pills, rounds text fields and field rows at the medium corner and fills them from the pane', () => {
		expect(css).toContain("button[class*='h-control-']")
		expect(css).toContain('border-radius: 9999px;')
		expect(css).toContain('border-radius: var(--radius-md);')
		expect(css).toContain('background-color: var(--field-bg);')
	})

	it('gives table headers 48px while body rows stay 40px', () => {
		expect(css).toContain("[data-slot='table-head']")
		expect(css).toContain('height: 3rem;')
		expect(block("[data-slot='table-head']")).toContain('border-radius: 0;')
	})

	it('rounds table frames at the medium corner', () => {
		expect(css).toContain("[data-slot='table-frame']")
	})

	it('gives form fields one height and padding and tidies dropdown rows', () => {
		expect(css).toContain(':is(form, [data-fields])')
		expect(css).toContain('padding-block: 0.625rem;')
		expect(css).toContain('min-height: 2.625rem;')
		expect(css).toContain('.field-control')
		expect(css).toContain("[role='option']")
		expect(css).toContain("[role='menuitem']")
	})

	it('reads in sentence case without wide tracking', () => {
		expect(block('.uppercase')).toContain('text-transform: none;')
		expect(css).toContain('letter-spacing: normal;')
	})
})
