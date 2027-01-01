'use client'

import type { DataTableToolbarProps } from 'types/components'
import { Input } from '@headlessui/react'
import { useId, useState } from 'react'
import { FiSearch, FiSliders } from 'react-icons/fi'
import { MdOutlineFilterAltOff } from 'react-icons/md'
import { classNames } from 'utils/classNames'
import { FilterControl } from './filter-control'
import { DateRangeFilter } from './date-range-filter'
import { ColumnVisibilityMenu } from './column-visibility-menu'
import { CONTROL, ICON, SEARCH_ICON } from './data-table-styles'
import { usePhone } from './use-phone'

export const DataTableToolbar = ({
	search,
	onSearch,
	disableSearch,
	filters,
	filterValue,
	onFilter,
	date,
	onDate,
	disableDateRange,
	onClear,
	disableClearFilters,
	columns,
	disableColumnVisibility,
}: DataTableToolbarProps) => {
	const phone = usePhone()
	const [open, setOpen] = useState(false)
	const panelId = useId()
	const collapsed = phone && !open

	return (
		<div className='text-foreground flex flex-wrap items-center justify-between gap-2'>
			{phone ? (
				<button
					type='button'
					aria-expanded={open}
					aria-controls={panelId}
					onClick={() => setOpen(value => !value)}
					className={classNames(
						CONTROL,
						'flex cursor-pointer items-center gap-1 whitespace-nowrap',
					)}>
					<FiSliders className={classNames(ICON, 'size-4')} aria-hidden='true' /> Filters
				</button>
			) : null}
			<div
				id={panelId}
				className={classNames(
					'flex w-full flex-wrap items-center gap-2 md:w-auto md:min-w-0 md:flex-1',
					{
						hidden: collapsed,
					},
				)}>
				<div className={classNames('relative w-full max-w-3xs', { hidden: disableSearch })}>
					<FiSearch className={SEARCH_ICON} />
					<Input
						type='text'
						value={search}
						placeholder='Search...'
						aria-label='Search'
						disabled={disableSearch}
						onChange={e => onSearch(e.target.value)}
						className={classNames(CONTROL, 'w-full pr-3 pl-9')}
					/>
				</div>
				{filters?.map(filter => (
					<FilterControl
						key={filter.id}
						filter={filter}
						value={filterValue(filter.id)}
						onChange={value => onFilter(filter.id, value)}
					/>
				))}
				<DateRangeFilter value={date} onChange={onDate} hidden={disableDateRange} />
			</div>
			<div className={classNames('flex items-center justify-center gap-2', { hidden: collapsed })}>
				<button
					type='reset'
					aria-label='Reset Filters'
					disabled={disableClearFilters}
					onClick={onClear}
					className={classNames(
						CONTROL,
						'flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap',
						{ hidden: disableClearFilters },
					)}>
					<MdOutlineFilterAltOff className={classNames(ICON, 'size-5')} aria-hidden='true' /> Clear
					Filters
				</button>
				<ColumnVisibilityMenu columns={columns} hidden={disableColumnVisibility} />
			</div>
		</div>
	)
}
