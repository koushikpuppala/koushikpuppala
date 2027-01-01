'use client'

import type {
	DataTableBodyRow,
	DataTableColumnDef,
	DataTableFeatures,
	DataTableProps,
	VisibleColumn,
} from 'types/components'
import type { RowData } from '@tanstack/react-table'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
	columnFilteringFeature,
	columnVisibilityFeature,
	createFilteredRowModel,
	createPaginatedRowModel,
	createSortedRowModel,
	filterFn_arrIncludes,
	filterFn_equals,
	filterFn_inDateRange,
	filterFn_inNumberRange,
	filterFn_includesString,
	filterFn_weakEquals,
	flexRender,
	globalFilteringFeature,
	rowPaginationFeature,
	rowSortingFeature,
	sortFn_alphanumeric,
	sortFn_basic,
	sortFn_datetime,
	sortFn_text,
	tableFeatures,
	useTable,
} from '@tanstack/react-table'
import { DataTableBody } from './data-table-body'
import { useTableUrlSync } from './use-table-url-sync'
import { usePhone } from './use-phone'
import { rowOpenProps } from './row-open'
import { classNames } from 'utils/classNames'
import { DataTableToolbar } from './data-table-toolbar'
import { DataTableHeadCell } from './data-table-head-cell'
import { DataTablePagination } from './data-table-pagination'
import { columnLabel, readInitialTableState } from './data-table-state'
import { Table, TableHeader, TableRow } from './table'

const SEARCH_DELAY = 300

const dataTableFeatures: DataTableFeatures = tableFeatures({
	columnFilteringFeature,
	globalFilteringFeature,
	columnVisibilityFeature,
	rowSortingFeature,
	rowPaginationFeature,
	filteredRowModel: createFilteredRowModel(),
	sortedRowModel: createSortedRowModel(),
	paginatedRowModel: createPaginatedRowModel(),
	filterFns: {
		includesString: filterFn_includesString,
		inNumberRange: filterFn_inNumberRange,
		equals: filterFn_equals,
		arrIncludes: filterFn_arrIncludes,
		inDateRange: filterFn_inDateRange,
		weakEquals: filterFn_weakEquals,
	},
	sortFns: {
		datetime: sortFn_datetime,
		alphanumeric: sortFn_alphanumeric,
		text: sortFn_text,
		basic: sortFn_basic,
	},
})

export const DataTable = <TData extends RowData>(props: DataTableProps<TData>) => {
	const searchParams = useSearchParams()
	const phone = usePhone()

	const { columns, data, filters, totalCount, emptyState } = props
	const {
		pageSize = 10,
		identifier = '',
		loading = false,
		disableSearch = false,
		disableSorting = false,
		disableDateRange = false,
		disablePagination = false,
		disableClearFilters = false,
		disablePageSizeOptions = false,
		disableColumnVisibility = false,
	} = props

	const prefix = identifier ? `${identifier}_` : ''
	const defaultPageSize = useRef(pageSize).current

	const [initial] = useState(() =>
		readInitialTableState({
			searchParams,
			prefix,
			filters,
			pageSize: disablePagination ? totalCount : defaultPageSize,
			defaultSort: props.defaultSort,
		}),
	)
	const [sorting, setSorting] = useState(initial.sorting)
	const [columnVisibility, setColumnVisibility] = useState(initial.columnVisibility)
	const [columnFilters, setColumnFilters] = useState(initial.columnFilters)
	const [search, setSearch] = useState(initial.search)
	const [searchInput, setSearchInput] = useState(initial.search)
	const [date, setDate] = useState(initial.date)
	const [pagination, setPagination] = useState(initial.pagination)

	const tableColumns = useMemo<DataTableColumnDef<TData>[]>(
		() => (columns.length ? columns : [{ id: '__empty', header: '' }]),
		[columns],
	)

	const table = useTable({
		data,
		columns: tableColumns,
		enableMultiSort: false,
		features: dataTableFeatures,
		defaultColumn: { enableSorting: false },
		onSortingChange: setSorting,
		manualSorting: props.manualSorting ?? true,
		manualFiltering: props.manualFiltering ?? true,
		manualPagination: props.manualPagination ?? true,
		onColumnFiltersChange: setColumnFilters,
		onColumnVisibilityChange: setColumnVisibility,
		pageCount: disablePagination ? 1 : Math.ceil(totalCount / pagination.pageSize),
		state: { sorting, pagination, columnFilters, columnVisibility, globalFilter: search },
		onPaginationChange: updater =>
			setPagination(prev => (typeof updater === 'function' ? updater(prev) : updater)),
	})

	// A server search costs a request, so it waits for typing to pause. A local filter does not.
	const searchDelay = (props.manualFiltering ?? true) ? SEARCH_DELAY : 0

	useEffect(() => {
		if (!searchDelay) return setSearch(searchInput)

		const timer = setTimeout(() => setSearch(searchInput), searchDelay)

		return () => clearTimeout(timer)
	}, [searchInput, searchDelay])

	// Compared rather than skipping the first run, so a linked page survives React running effects
	// twice in development.
	const view = JSON.stringify([search, date.from, date.to, columnFilters, sorting])
	const lastView = useRef(view)

	useEffect(() => {
		if (lastView.current === view) return

		lastView.current = view
		setPagination(prev => (prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }))
	}, [view])

	// Rows can be removed from under the page on show, so move back to the last page there is.
	const lastPage = Math.max(0, Math.ceil(totalCount / pagination.pageSize) - 1)
	const pastTheEnd =
		!disablePagination && !loading && totalCount > 0 && pagination.pageIndex > lastPage

	useEffect(() => {
		if (pastTheEnd) setPagination(prev => ({ ...prev, pageIndex: lastPage }))
	}, [pastTheEnd, lastPage])

	useTableUrlSync({
		prefix,
		defaultPageSize,
		pagination,
		search,
		date,
		sorting,
		columnFilters,
		columnVisibility,
		disableSearch,
		disableDateRange,
		disablePageSizeOptions,
	})

	const clearFilters = () => {
		setSearch('')
		setSearchInput('')
		setDate({ from: '', to: '' })
		setPagination({ pageIndex: 0, pageSize: disablePagination ? totalCount : pageSize })

		table.resetSorting()
		table.resetGlobalFilter()
		table.resetColumnFilters()
		table.resetColumnVisibility()
	}

	const changePageSize = (size: number) => {
		const maxPageIndex = Math.max(0, Math.ceil(totalCount / size) - 1)

		setPagination(prev => ({ pageIndex: Math.min(prev.pageIndex, maxPageIndex), pageSize: size }))
	}

	const hasActiveFilters = Boolean(
		search || date.from || date.to || columnFilters.some(filter => filter.value),
	)

	const hideableColumns: VisibleColumn[] = table
		.getAllColumns()
		.filter(column => column.getCanHide())
		.map(column => ({
			id: column.id,
			label: columnLabel(column.columnDef.header, column.id),
			visible: column.getIsVisible(),
			toggle: () => column.toggleVisibility(!column.getIsVisible()),
		}))

	const visibleColumnIds = table
		.getAllColumns()
		.filter(column => column.getIsVisible())
		.map(column => column.id)

	const rows: DataTableBodyRow[] = loading
		? []
		: table.getRowModel().rows.map(row => ({
				id: row.id,
				onOpen: props.onRowClick ? () => props.onRowClick?.(row.original) : undefined,
				cells: row.getVisibleCells().map(cell => ({
					id: cell.id,
					sticky: cell.column.id === 'actions',
					content: flexRender(cell.column.columnDef.cell, cell.getContext()),
				})),
			}))

	return (
		<div className='relative flex w-full flex-col gap-4'>
			<DataTableToolbar
				search={searchInput}
				onSearch={setSearchInput}
				disableSearch={disableSearch}
				filters={filters}
				filterValue={id => table.getColumn(id)?.getFilterValue()?.toString()}
				onFilter={(id, value) => table.getColumn(id)?.setFilterValue(value)}
				date={date}
				onDate={setDate}
				disableDateRange={disableDateRange}
				onClear={clearFilters}
				disableClearFilters={disableClearFilters}
				columns={hideableColumns}
				disableColumnVisibility={disableColumnVisibility}
			/>

			<p role='status' className='sr-only'>
				{loading ? 'Loading rows…' : ''}
			</p>

			{phone && props.renderCard && !loading && table.getRowModel().rows.length > 0 ? (
				<ul className='flex flex-col gap-3'>
					{table.getRowModel().rows.map(row => (
						<li
							key={row.id}
							data-slot='table-frame'
							className={classNames(
								'border-border bg-surface rounded-lg border p-4',
								props.onRowClick &&
									'focus-ring:ring-2 focus-ring:ring-ring cursor-pointer outline-none',
							)}
							{...rowOpenProps(props.onRowClick && (() => props.onRowClick?.(row.original)))}>
							{props.renderCard?.(row.original)}
						</li>
					))}
				</ul>
			) : (
				<div
					data-slot='table-frame'
					className='border-border bg-surface overflow-hidden rounded-lg border'>
					<Table aria-busy={loading}>
						<TableHeader>
							{table.getHeaderGroups().map(headerGroup => (
								<TableRow
									key={headerGroup.id}
									className='cursor-default border-b-0 hover:bg-transparent'>
									{headerGroup.headers
										.filter(header => header.column.getIsVisible())
										.map(header => (
											<DataTableHeadCell
												key={header.id}
												label={columnLabel(header.column.columnDef.header, header.id)}
												sortable={header.column.getCanSort() && !disableSorting}
												sorted={header.column.getIsSorted()}
												onSort={header.column.getToggleSortingHandler()}
												sticky={header.column.id === 'actions'}>
												{header.isPlaceholder
													? null
													: flexRender(header.column.columnDef.header, header.getContext())}
											</DataTableHeadCell>
										))}
								</TableRow>
							))}
						</TableHeader>
						<DataTableBody
							loading={loading}
							skeletonRows={pagination.pageSize || 5}
							columnIds={visibleColumnIds}
							rows={rows}
							emptyState={emptyState}
							hasActiveFilters={hasActiveFilters}
						/>
					</Table>
				</div>
			)}

			{!disablePagination && (
				<DataTablePagination
					pagination={pagination}
					totalCount={totalCount}
					canPrevious={table.getCanPreviousPage()}
					canNext={table.getCanNextPage()}
					onPrevious={() => table.previousPage()}
					onNext={() => table.nextPage()}
					onPageSize={changePageSize}
					disablePageSizeOptions={disablePageSizeOptions}
				/>
			)}
		</div>
	)
}
