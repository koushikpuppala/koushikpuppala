import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const glass = readFileSync(join(__dirname, 'glass.css'), 'utf8')
const tokens = readFileSync(join(__dirname, 'tokens.css'), 'utf8')
const globals = readFileSync(join(__dirname, 'globals.css'), 'utf8')

describe('glass mode', () => {
	it('is imported after the token layer', () => {
		expect(globals.indexOf("@import './glass.css';")).toBeGreaterThan(
			globals.indexOf("@import './tokens.css';"),
		)
	})

	it('only blurs under the glass class, so the flat theme stays solid', () => {
		const rules = glass.split('}').filter(rule => rule.includes('backdrop-filter: blur'))
		expect(rules.length).toBeGreaterThan(0)
		for (const rule of rules) expect(rule).toContain('.glass ')
		expect(tokens).not.toContain('backdrop-filter')
	})

	it('covers the floating surfaces and leaves cards and tables alone', () => {
		for (const hook of [
			'[data-glass]',
			"[role='listbox']",
			"[role='menu']",
			"[data-slot='popover-panel']",
		])
			expect(glass).toContain(hook)
		const rules = glass.replace(/\/\*[\s\S]*?\*\//g, '')
		expect(rules).not.toContain('table-')
		expect(rules).not.toContain('input')
		expect(rules).not.toContain('textarea')
	})

	it('falls back to solid panes for reduced transparency and without backdrop blur', () => {
		expect(glass).toContain('@media (prefers-reduced-transparency: reduce)')
		expect(glass).toContain('@supports not (backdrop-filter: blur(1px))')
		expect(glass).toContain('backdrop-filter: none;')
	})

	it('draws the red and navy glow behind the panes in both themes', () => {
		expect(glass).toContain('--glow-warm')
		expect(glass).toContain('--glow-lift')
		expect(glass).toContain('.glass.dark')
	})
})
