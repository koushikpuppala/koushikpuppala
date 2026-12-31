import { describe, expect, it } from 'vitest'
import { destinationFrom, loginPath } from 'lib/destination'

describe('destinationFrom', () => {
	it('returns the requested page of this site', () => {
		expect(destinationFrom('?next=%2Fcontent%2Fprojects%3Fpage%3D2')).toBe(
			'/content/projects?page=2',
		)
	})

	it.each([
		'',
		'?next=https%3A%2F%2Fevil.test',
		'?next=%2F%2Fevil.test%2Fx',
		'?next=%2F%5Cevil.test',
		'?next=%2F%09%2Fevil.test',
		'?next=content',
		'?next=%2Flogin',
	])('goes home for %s', search => {
		expect(destinationFrom(search)).toBe('/')
	})
})

describe('loginPath', () => {
	it('carries the page that was asked for', () => {
		expect(loginPath('/content/projects', '?page=2')).toBe(
			'/login?next=%2Fcontent%2Fprojects%3Fpage%3D2',
		)
	})

	it('adds nothing for the home page', () => {
		expect(loginPath('/', '')).toBe('/login')
	})
})
