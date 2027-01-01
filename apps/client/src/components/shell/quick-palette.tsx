'use client'

import type {
	HighlightProps,
	PaletteRow,
	QuickPaletteProps,
	SearchEntry,
} from 'types/components/client'
import { Search } from 'components/icons'
import { classNames } from 'utils/classNames'
import { useRouter } from 'next/navigation'
import {
	type KeyboardEvent as ReactKeyboardEvent,
	Fragment,
	useEffect,
	useMemo,
	useRef,
	useState,
} from 'react'
import { allDestinations } from 'components/shell/navigation'
import { SEARCH_KIND_LABELS, searchEntries, splitMatches } from 'lib/search-index'

const Highlight = ({ text, query }: HighlightProps) => (
	<>
		{splitMatches(text, query).map(part =>
			part.match ? (
				<mark key={part.key} className='text-signal-ink bg-transparent font-semibold'>
					{part.text}
				</mark>
			) : (
				<Fragment key={part.key}>{part.text}</Fragment>
			),
		)}
	</>
)

export const QuickPalette = ({ open, onOpenChange, socials }: QuickPaletteProps) => {
	const router = useRouter()

	const [query, setQuery] = useState('')

	const [selectedIndex, setSelectedIndex] = useState(0)

	const [entries, setEntries] = useState<SearchEntry[]>([])

	const inputRef = useRef<HTMLInputElement>(null)

	useEffect(() => {
		if (open) {
			setQuery('')
			setSelectedIndex(0)

			setTimeout(() => inputRef.current?.focus(), 50)

			const previous = document.body.style.overflow

			document.body.style.overflow = 'hidden'

			return () => {
				document.body.style.overflow = previous
			}
		}
	}, [open])

	// The index is fetched once, the first time the palette opens; pages and socials still work without it.
	useEffect(() => {
		if (!open || entries.length > 0) return

		const controller = new AbortController()

		fetch('/api/search-index', { signal: controller.signal })
			.then(response => (response.ok ? response.json() : []))
			.then((data: SearchEntry[]) => setEntries(Array.isArray(data) ? data : []))
			.catch(() => undefined)

		return () => controller.abort()
	}, [open, entries.length])

	const rows = useMemo<PaletteRow[]>(() => {
		const q = query.trim().toLowerCase()

		const go = (href: string) => () => {
			onOpenChange(false)
			router.push(href)
		}

		const pages: PaletteRow[] = allDestinations
			.filter(item => !q || item.label.toLowerCase().includes(q))
			.map(item => ({
				key: `page:${item.href}`,
				group: 'Pages',
				label: item.label,
				detail: item.href,
				run: go(item.href),
			}))

		const records: PaletteRow[] = searchEntries(entries, query).map(entry => ({
			key: `${entry.kind}:${entry.id}`,
			group: SEARCH_KIND_LABELS[entry.kind],
			label: entry.title,
			detail: entry.subtitle,
			run: go(entry.href),
		}))

		const elsewhere: PaletteRow[] = socials
			.filter(s => !q || s.label?.toLowerCase().includes(q) || s.handle?.toLowerCase().includes(q))
			.map(social => ({
				key: `social:${social.id}`,
				group: 'Elsewhere',
				label: social.label ?? '',
				detail: social.handle ?? '',
				run: () => {
					onOpenChange(false)
					window.open(social.url, '_blank', 'noopener,noreferrer')
				},
			}))

		return [...pages, ...records, ...elsewhere]
	}, [query, entries, socials, onOpenChange, router])

	// One extra slot past the last row, so ArrowUp from the top wraps to "nothing" and Enter just closes.
	const totalItems = rows.length + 1

	const handleKeyDown = (e: ReactKeyboardEvent) => {
		if (e.key === 'Escape') {
			e.preventDefault()
			onOpenChange(false)
		} else if (e.key === 'ArrowDown') {
			e.preventDefault()
			setSelectedIndex(prev => (prev + 1) % totalItems)
		} else if (e.key === 'ArrowUp') {
			e.preventDefault()
			setSelectedIndex(prev => (prev - 1 + totalItems) % totalItems)
		} else if (e.key === 'Enter') {
			e.preventDefault()

			const row = rows[selectedIndex]

			if (row) row.run()
			else onOpenChange(false)
		}
	}

	if (!open) return null

	const noMatches = rows.length === 0 && query.trim().length > 0

	return (
		<div className='fixed inset-0 z-70 flex items-start justify-center px-4 pt-20 sm:pt-28'>
			<button
				type='button'
				aria-label='Close quick navigation'
				className='bg-background/80 fixed inset-0 cursor-default backdrop-blur-md transition-opacity'
				onClick={() => onOpenChange(false)}
				tabIndex={-1}
			/>
			<div
				role='dialog'
				aria-modal='true'
				aria-label='Quick navigation'
				className='border-border bg-surface relative w-full max-w-xl overflow-hidden rounded-2xl border shadow-(--shadow-lift)'
				onKeyDown={handleKeyDown}>
				<div className='border-border flex items-center border-b px-4'>
					<Search className='text-muted-foreground size-4 shrink-0 opacity-60' />
					<input
						ref={inputRef}
						value={query}
						onChange={e => {
							setQuery(e.target.value)
							setSelectedIndex(0)
						}}
						placeholder='Jump to a page, or search…'
						aria-label='Search pages, projects, experience, skills and education'
						className='text-foreground placeholder:text-muted-foreground h-12 w-full bg-transparent px-3 text-sm outline-none'
					/>
					<kbd className='border-border bg-background/80 text-muted-foreground rounded border px-1.5 py-0.5 font-mono text-[0.625rem]'>
						ESC
					</kbd>
				</div>

				<p className='sr-only' role='status'>
					{query.trim() ? `${rows.length} results` : ''}
				</p>

				<div className='max-h-96 overflow-y-auto p-2'>
					{noMatches ? (
						<p className='text-muted-foreground py-6 text-center text-sm'>
							No matches found for &ldquo;{query}&rdquo;.
						</p>
					) : null}

					{rows.map((row, i) => {
						const isSelected = selectedIndex === i
						const heading = i === 0 || rows[i - 1]?.group !== row.group

						return (
							<Fragment key={row.key}>
								{heading ? (
									<p className='text-muted-foreground px-2 py-1 font-mono text-[0.6875rem] tracking-wider uppercase'>
										{row.group}
									</p>
								) : null}
								<button
									type='button'
									onClick={row.run}
									onMouseEnter={() => setSelectedIndex(i)}
									className={classNames(
										'flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2 text-left text-sm transition-colors',
										isSelected
											? 'bg-accent text-accent-foreground'
											: 'text-foreground/80 hover:bg-accent/60',
									)}>
									<span className='min-w-0 truncate'>
										<Highlight text={row.label} query={query} />
									</span>
									<span className='text-muted-foreground max-w-[55%] truncate font-mono text-xs'>
										<Highlight text={row.detail} query={query} />
									</span>
								</button>
							</Fragment>
						)
					})}
				</div>
			</div>
		</div>
	)
}
