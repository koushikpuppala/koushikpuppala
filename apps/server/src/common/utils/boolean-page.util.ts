import type { BooleanPageOptions } from 'types/server'

// The Prisma 8 client cannot sort by a boolean column. A list sorted by one is the rows of one value
// followed by the rows of the other, so one page is cut from those two groups, each ordered by the
// caller's own tie break.
export const pageByBoolean = async <Row>({
	descending,
	skip,
	take,
	count,
	fetch,
}: BooleanPageOptions<Row>): Promise<{ items: Row[]; total: number }> => {
	const values = descending ? [true, false] : [false, true]
	const counts = await Promise.all(values.map(count))
	let before = 0
	let taken = 0

	const windows = values.map((value, index) => {
		const inGroup = counts[index] ?? 0
		const offset = Math.max(skip - before, 0)
		const size = Math.min(Math.max(inGroup - offset, 0), take - taken)

		before += inGroup
		taken += size

		return { value, offset, size }
	})

	const pages = await Promise.all(
		windows.map(({ value, offset, size }) => (size > 0 ? fetch(value, offset, size) : [])),
	)

	return { items: pages.flat(), total: before }
}
