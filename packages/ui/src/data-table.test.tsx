import type { DataTableColumnDef } from 'types/components'

import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { DataTable } from './designs/data-table'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'

const replace = vi.fn()
let address = ''
vi.mock('next/navigation', () => ({
	usePathname: () => '/content',
	useRouter: () => ({ replace, push: vi.fn() }),
	useSearchParams: () => new URLSearchParams(address),
}))

type Row = { id: string; name: string; role: string }

const columns: DataTableColumnDef<Row>[] = [
	{ accessorKey: 'name', header: 'Name' },
	{ accessorKey: 'role', header: 'Role' },
]

const rows: Row[] = Array.from({ length: 12 }, (_, i) => ({
	id: String(i + 1),
	name: `Person ${String(i + 1).padStart(2, '0')}`,
	role: i % 2 ? 'EDITOR' : 'ADMIN',
}))

const bodyRows = () => within(screen.getAllByRole('rowgroup')[1] as HTMLElement).getAllByRole('row')

describe('DataTable', () => {
	beforeEach(() => {
		replace.mockClear()
		address = ''
	})

	it('labels the search box for assistive technology', () => {
		render(<DataTable data={rows} columns={columns} totalCount={rows.length} />)

		expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument()
	})

	describe('row click', () => {
		it('opens a row from a click or Enter, but not from a control inside it', async () => {
			const onRowClick = vi.fn()
			const withButton: DataTableColumnDef<Row>[] = [
				...columns,
				{ id: 'act', header: 'Act', cell: () => <button type='button'>Inner</button> },
			]
			render(
				<DataTable
					data={rows.slice(0, 3)}
					columns={withButton}
					totalCount={3}
					onRowClick={onRowClick}
				/>,
			)

			await userEvent.click(screen.getAllByRole('button', { name: 'Inner' })[0] as HTMLElement)
			expect(onRowClick).not.toHaveBeenCalled()

			await userEvent.click(screen.getByText('Person 02'))
			expect(onRowClick).toHaveBeenLastCalledWith(rows[1])

			bodyRows()[2]?.focus()
			await userEvent.keyboard('{Enter}')
			expect(onRowClick).toHaveBeenLastCalledWith(rows[2])
		})

		it('leaves rows inert when no handler is given', async () => {
			render(<DataTable data={rows.slice(0, 3)} columns={columns} totalCount={3} />)

			expect(bodyRows()[0]).not.toHaveAttribute('tabindex')
		})
	})

	describe('server mode (default)', () => {
		it('renders the rows it is given and leaves filtering to the API', async () => {
			render(<DataTable data={rows} columns={columns} totalCount={rows.length} />)

			await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'Person 07')

			expect(bodyRows()).toHaveLength(rows.length)
			await waitFor(() =>
				expect(replace).toHaveBeenLastCalledWith('/content?search=Person+07', { scroll: false }),
			)
		})

		it('requests the next page through the URL', async () => {
			render(<DataTable data={rows.slice(0, 5)} columns={columns} totalCount={12} pageSize={5} />)

			expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()

			await userEvent.click(screen.getByRole('button', { name: 'Next' }))

			expect(replace).toHaveBeenLastCalledWith('/content?page=2', { scroll: false })
		})

		it('changes the page size through the URL', async () => {
			render(<DataTable data={rows} columns={columns} totalCount={rows.length} />)

			await userEvent.click(screen.getByRole('button', { name: 'Rows per page' }))
			await userEvent.click(screen.getByRole('option', { name: '25' }))

			expect(replace).toHaveBeenLastCalledWith('/content?pageSize=25', { scroll: false })
		})

		it('namespaces URL params with the identifier', async () => {
			render(
				<DataTable data={rows} columns={columns} totalCount={rows.length} identifier='users' />,
			)

			await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'x')

			await waitFor(() =>
				expect(replace).toHaveBeenLastCalledWith('/content?users_search=x', { scroll: false }),
			)
		})

		it('waits for typing to pause before asking for results', async () => {
			render(<DataTable data={rows} columns={columns} totalCount={rows.length} />)

			await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'abc')

			await waitFor(() => expect(replace).toHaveBeenCalled())
			expect(replace.mock.calls.map(([url]) => url)).toEqual(['/content?search=abc'])
		})

		it('moves back to the last page when rows are removed from under it', async () => {
			const table = (totalCount: number) => (
				<DataTable data={rows.slice(0, 1)} columns={columns} totalCount={totalCount} pageSize={5} />
			)
			const { rerender } = render(table(6))
			await userEvent.click(screen.getByRole('button', { name: 'Next' }))
			expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()

			rerender(table(5))

			expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
		})

		it('keeps a linked page when React runs effects twice', () => {
			address = 'page=2'

			render(
				<StrictMode>
					<DataTable data={rows.slice(0, 5)} columns={columns} totalCount={12} pageSize={5} />
				</StrictMode>,
			)

			expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled()
		})
	})

	describe('client mode', () => {
		const clientProps = { manualFiltering: false, manualPagination: false } as const

		it('filters rows locally', async () => {
			render(<DataTable data={rows} columns={columns} totalCount={rows.length} {...clientProps} />)

			await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'Person 07')

			expect(bodyRows()).toHaveLength(1)
			expect(screen.getByText('Person 07')).toBeInTheDocument()
		})

		it('shows the empty state when nothing matches', async () => {
			render(<DataTable data={rows} columns={columns} totalCount={rows.length} {...clientProps} />)

			await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'nobody')

			expect(screen.getByText('No data found')).toBeInTheDocument()
			expect(screen.getByText(/Nothing matches the selected filters/)).toBeInTheDocument()
		})

		it('pages through rows locally', async () => {
			render(
				<DataTable
					data={rows}
					columns={columns}
					totalCount={rows.length}
					pageSize={5}
					{...clientProps}
				/>,
			)

			expect(bodyRows()).toHaveLength(5)

			await userEvent.click(screen.getByRole('button', { name: 'Next' }))

			expect(screen.getByText('Person 06')).toBeInTheDocument()
			expect(screen.queryByText('Person 01')).not.toBeInTheDocument()
		})
	})

	it('makes columns sortable only when they opt in', () => {
		const sortable: DataTableColumnDef<Row>[] = [
			{ accessorKey: 'name', header: 'Name', enableSorting: true },
			{ accessorKey: 'role', header: 'Role' },
		]
		render(<DataTable data={rows} columns={sortable} totalCount={rows.length} />)

		expect(screen.getByRole('button', { name: 'Sort by Name' })).toBeInTheDocument()
		expect(screen.queryByRole('button', { name: 'Sort by Role' })).not.toBeInTheDocument()
		expect(screen.getByRole('columnheader', { name: /Name/ })).toHaveAttribute('aria-sort', 'none')
	})

	it('announces loading and marks the table busy until rows arrive', () => {
		const { rerender } = render(<DataTable data={[]} columns={columns} totalCount={0} loading />)

		expect(screen.getByRole('status')).toHaveTextContent('Loading rows…')
		expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true')

		rerender(<DataTable data={rows} columns={columns} totalCount={rows.length} />)

		expect(screen.getByRole('status')).toBeEmptyDOMElement()
		expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'false')
	})

	it('labels the date range button', () => {
		render(<DataTable data={rows} columns={columns} totalCount={rows.length} />)

		expect(screen.getByRole('button', { name: 'Select date range' })).toBeInTheDocument()
	})

	it('shows the custom empty state only while no filter is active', async () => {
		render(
			<DataTable
				data={[]}
				columns={columns}
				totalCount={0}
				emptyState={{ title: 'No projects yet', description: 'Create your first one.' }}
			/>,
		)

		expect(screen.getByText('No projects yet')).toBeInTheDocument()

		await userEvent.type(screen.getByRole('textbox', { name: 'Search' }), 'x')

		expect(await screen.findByText('No data found')).toBeInTheDocument()
		expect(screen.queryByText('No projects yet')).not.toBeInTheDocument()
	})
})
