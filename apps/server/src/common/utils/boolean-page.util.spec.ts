import { describe, expect, it } from 'vitest'

import { pageByBoolean } from './boolean-page.util'

const rows = { false: ['f1', 'f2', 'f3'], true: ['t1', 't2'] }

const page = (descending: boolean, skip: number, take: number) =>
	pageByBoolean({
		descending,
		skip,
		take,
		count: async value => rows[String(value) as 'true' | 'false'].length,
		fetch: async (value, offset, size) =>
			rows[String(value) as 'true' | 'false'].slice(offset, offset + size),
	})

describe('pageByBoolean', () => {
	it('lists false rows first when ascending and true rows first when descending', async () => {
		expect((await page(false, 0, 10)).items).toEqual(['f1', 'f2', 'f3', 't1', 't2'])
		expect((await page(true, 0, 10)).items).toEqual(['t1', 't2', 'f1', 'f2', 'f3'])
	})

	it('cuts each page across the group boundary and reports the total', async () => {
		expect(await page(false, 0, 2)).toEqual({ items: ['f1', 'f2'], total: 5 })
		expect(await page(false, 2, 2)).toEqual({ items: ['f3', 't1'], total: 5 })
		expect(await page(false, 4, 2)).toEqual({ items: ['t2'], total: 5 })
	})

	it('returns no items past the end and fetches nothing for an empty window', async () => {
		const fetched: Array<[boolean, number, number]> = []

		const result = await pageByBoolean({
			descending: false,
			skip: 10,
			take: 5,
			count: async value => (value ? 2 : 3),
			fetch: async (value, offset, size) => {
				fetched.push([value, offset, size])

				return []
			},
		})

		expect(result).toEqual({ items: [], total: 5 })
		expect(fetched).toEqual([])
	})
})
