'use client'

import type { CommandItem, CommandPaletteProps, SearchResult } from 'types/components/admin'
import { useEffect, useState, useMemo, useRef, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import {
	Activity,
	BookOpen,
	Briefcase,
	ExternalLink,
	Eye,
	FileText,
	FolderKanban,
	Gauge,
	Image as ImageIcon,
	Inbox,
	Layers,
	LayoutDashboard,
	LogOut,
	Moon,
	Pencil,
	Plus,
	ScrollText,
	ShieldCheck,
	Search,
	Settings,
	Share2,
	Sparkles,
	Sun,
	Trash2,
	Users,
	Wrench,
} from 'components/icons'
import { Input } from 'ui/input'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { SEARCH_SOURCES, viewHref } from 'lib/search-sources'
import { toItems } from 'actions/collection'
import { useToast } from 'lib/toast'
import { DATA_CHANGED_EVENT } from 'lib/use-server-list'
import { Dialog, DialogContent } from 'components/ui/dialog'
import { useAuth } from 'lib/auth'
import { useTheme } from 'lib/theme'
import { guardedNavigate } from 'lib/use-leave-guard'
import { classNames } from 'utils/classNames'
import { SITE_URL } from 'constants/site-url'

const CREATE_TARGETS = [
	{ label: 'project', href: '/content/projects/new' },
	{ label: 'experience', href: '/content/experience/new' },
	{ label: 'education', href: '/content/education/new' },
	{ label: 'skill', href: '/content/services?new=1' },
	{ label: 'social link', href: '/content/social?new=1' },
	{ label: 'user', href: '/users?new=1' },
	{ label: 'access rule', href: '/access-rules?new=1' },
]

const MIN_SEARCH = 2
const PER_SOURCE = 4

export const CommandPalette = ({ open, onOpenChange }: CommandPaletteProps) => {
	const router = useRouter()
	const { logout } = useAuth()
	const { theme, toggleTheme, glass, toggleGlass } = useTheme()
	const [query, setQuery] = useState('')
	const [selectedIndex, setSelectedIndex] = useState(0)
	const inputRef = useRef<HTMLInputElement>(null)
	const listRef = useRef<HTMLDivElement>(null)
	const { notify } = useToast()
	const [results, setResults] = useState<SearchResult[]>([])
	const [searching, setSearching] = useState(false)
	const [pendingDelete, setPendingDelete] = useState<SearchResult | null>(null)

	useEffect(() => {
		if (open) {
			setQuery('')
			setResults([])
			setSelectedIndex(0)
			setTimeout(() => inputRef.current?.focus(), 50)
		}
	}, [open])

	const commands = useMemo<CommandItem[]>(() => {
		const navigate = (href: string) => {
			onOpenChange(false)
			guardedNavigate(() => router.push(href))
		}

		return [
			{
				id: 'dash',
				label: 'Dashboard',
				category: 'Navigation',
				icon: LayoutDashboard,
				action: () => navigate('/'),
			},
			{
				id: 'home',
				label: 'Home Page Content',
				category: 'Content',
				icon: Sparkles,
				action: () => navigate('/content/home'),
			},
			{
				id: 'about',
				label: 'About Page Content',
				category: 'Content',
				icon: FileText,
				action: () => navigate('/content/about'),
			},
			{
				id: 'projects',
				label: 'Projects & Work',
				category: 'Content',
				icon: FolderKanban,
				action: () => navigate('/content/projects'),
			},
			{
				id: 'experience',
				label: 'Experience Timeline',
				category: 'Content',
				icon: Briefcase,
				action: () => navigate('/content/experience'),
			},
			{
				id: 'education',
				label: 'Education & Honors',
				category: 'Content',
				icon: BookOpen,
				action: () => navigate('/content/education'),
			},
			{
				id: 'services',
				label: 'Skills (Services)',
				category: 'Content',
				icon: Wrench,
				action: () => navigate('/content/services'),
			},
			{
				id: 'resume',
				label: 'Resume Document',
				category: 'Content',
				icon: ScrollText,
				action: () => navigate('/content/resume'),
			},
			{
				id: 'social',
				label: 'Social Channels',
				category: 'Content',
				icon: Share2,
				action: () => navigate('/content/social'),
			},
			{
				id: 'media',
				label: 'Media Library',
				category: 'Operations',
				icon: ImageIcon,
				action: () => navigate('/media'),
			},
			{
				id: 'messages',
				label: 'Inquiries & Messages',
				category: 'Operations',
				icon: Inbox,
				action: () => navigate('/messages'),
			},
			{
				id: 'audit',
				label: 'Audit Logs',
				category: 'Operations',
				icon: Activity,
				action: () => navigate('/audit-logs'),
			},
			{
				id: 'metrics',
				label: 'API Telemetry',
				category: 'Operations',
				icon: Gauge,
				action: () => navigate('/api-metrics'),
			},
			{
				id: 'users',
				label: 'Users & Permissions',
				category: 'Operations',
				icon: Users,
				action: () => navigate('/users'),
			},
			{
				id: 'access-rules',
				label: 'Access Rules',
				category: 'Operations',
				icon: ShieldCheck,
				action: () => navigate('/access-rules'),
			},
			{
				id: 'settings',
				label: 'Site Metadata & SEO',
				category: 'Configuration',
				icon: Settings,
				action: () => navigate('/settings'),
			},
			...CREATE_TARGETS.map(target => ({
				id: `new-${target.href}`,
				label: `New ${target.label}`,
				category: 'Create',
				icon: Plus,
				action: () => navigate(target.href),
			})),
			{
				id: 'theme',
				label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`,
				category: 'Preferences',
				icon: theme === 'dark' ? Sun : Moon,
				action: () => {
					toggleTheme()
					onOpenChange(false)
				},
			},
			{
				id: 'glass',
				label: `Turn Glass ${glass ? 'Off' : 'On'}`,
				category: 'Preferences',
				icon: Layers,
				action: () => {
					toggleGlass()
					onOpenChange(false)
				},
			},
			{
				id: 'livesite',
				label: 'Open Live Portfolio Site',
				category: 'External',
				icon: ExternalLink,
				action: () => {
					window.open(SITE_URL, '_blank', 'noopener,noreferrer')
					onOpenChange(false)
				},
			},
			{
				id: 'logout',
				label: 'Sign Out of CMS',
				category: 'Account',
				icon: LogOut,
				action: () => {
					onOpenChange(false)
					logout()
				},
			},
		]
	}, [router, onOpenChange, theme, toggleTheme, glass, toggleGlass, logout])

	const filtered = useMemo(() => {
		if (!query.trim()) return commands
		const q = query.toLowerCase()
		return commands.filter(
			c => c.label.toLowerCase().includes(q) || c.category.toLowerCase().includes(q),
		)
	}, [commands, query])

	// Records are searched in the API, one request per kind, and a newer keystroke cancels the old ones.
	useEffect(() => {
		const term = query.trim()

		if (!open || term.length < MIN_SEARCH) {
			setResults([])
			setSearching(false)
			return
		}

		const controller = new AbortController()
		setSearching(true)

		const timer = setTimeout(async () => {
			const found = await Promise.all(
				SEARCH_SOURCES.map(async source => {
					const params = new URLSearchParams({ search: term, limit: String(PER_SOURCE) })
					const res = await source.list(params, controller.signal)

					if (!res.data) return []

					return toItems(res.data).flatMap((item): SearchResult[] => {
						const id = typeof item.id === 'string' ? item.id : ''
						const { title, subtitle } = source.describe(item)

						return id && title ? [{ key: `${source.id}:${id}`, id, title, subtitle, source }] : []
					})
				}),
			)

			if (controller.signal.aborted) return

			setResults(found.flat())
			setSearching(false)
		}, 250)

		return () => {
			clearTimeout(timer)
			controller.abort()
		}
	}, [query, open])

	const items = useMemo<CommandItem[]>(() => {
		const go = (href: string) => {
			onOpenChange(false)
			guardedNavigate(() => router.push(href))
		}

		const records = results.map((result): CommandItem => ({
			id: result.key,
			label: result.title,
			category: result.source.label,
			icon: result.source.icon,
			result,
			action: () =>
				go(
					result.source.editHref
						? result.source.editHref(result.id)
						: viewHref(result.source, result.title),
				),
		}))

		return [...filtered, ...records]
	}, [filtered, results, router, onOpenChange])

	useEffect(() => {
		setSelectedIndex(0)
	}, [query, results])

	useEffect(() => {
		listRef.current?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: 'nearest' })
	}, [selectedIndex])

	const viewResult = (result: SearchResult) => {
		onOpenChange(false)
		guardedNavigate(() => router.push(viewHref(result.source, result.title)))
	}

	const editResult = (result: SearchResult) => {
		onOpenChange(false)
		guardedNavigate(() =>
			router.push(
				result.source.editHref
					? result.source.editHref(result.id)
					: viewHref(result.source, result.title),
			),
		)
	}

	const askDelete = (result: SearchResult) => {
		onOpenChange(false)
		setPendingDelete(result)
	}

	const confirmDelete = async () => {
		if (!pendingDelete) return

		const res = await pendingDelete.source.remove(pendingDelete.id)

		if (res.error) throw new Error(res.error)

		window.dispatchEvent(new Event(DATA_CHANGED_EVENT))
		notify('success', `Deleted "${pendingDelete.title}".`)
	}

	const handleKeyDown = (e: KeyboardEvent) => {
		if (e.key === 'ArrowDown') {
			e.preventDefault()
			setSelectedIndex(prev => (prev + 1) % (items.length || 1))
		} else if (e.key === 'ArrowUp') {
			e.preventDefault()
			setSelectedIndex(prev => (prev - 1 + items.length) % (items.length || 1))
		} else if (e.key === 'Enter') {
			e.preventDefault()
			const current = items[selectedIndex]

			if (current?.result && (e.ctrlKey || e.metaKey)) viewResult(current.result)
			else current?.action()
		} else if (e.key === 'Delete' && e.shiftKey) {
			const current = items[selectedIndex]

			if (current?.result) {
				e.preventDefault()
				askDelete(current.result)
			}
		} else if (e.key === 'Escape') {
			e.preventDefault()
			onOpenChange(false)
		}
	}

	return (
		<>
			<Dialog open={open} onOpenChange={onOpenChange}>
				<DialogContent
					aria-label='Command palette'
					className='border-border bg-surface shadow-overlay max-w-xl overflow-hidden rounded-2xl p-0'>
					<div data-fields className='border-border flex items-center gap-3 border-b px-4 py-3'>
						<Search className='text-muted-foreground size-4 shrink-0' />
						<Input
							ref={inputRef}
							type='text'
							value={query}
							onChange={e => setQuery(e.target.value)}
							onKeyDown={handleKeyDown}
							placeholder='Search pages, records and commands…'
							aria-label='Search commands'
							className='w-full'
						/>
						<button
							type='button'
							onClick={() => onOpenChange(false)}
							aria-label='Close command palette'
							className='border-border bg-surface-strong text-muted-foreground hover:text-foreground focus-ring:ring-2 focus-ring:ring-signal/40 text-caption ml-3 shrink-0 cursor-pointer rounded border px-1.5 py-0.5 font-mono transition-colors outline-none'>
							ESC
						</button>
					</div>

					<div ref={listRef} className='max-h-80 space-y-1 overflow-y-auto p-2'>
						{items.length === 0 ? (
							<div className='text-muted-foreground py-8 text-center font-mono text-xs'>
								{searching ? 'Searching…' : `Nothing found matching "${query}"`}
							</div>
						) : (
							items.map((item, idx) => {
								const Icon = item.icon
								const isSelected = idx === selectedIndex
								const { result } = item
								return (
									<div
										key={item.id}
										data-selected={isSelected}
										className={classNames(
											'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs transition-colors',
											isSelected ? 'bg-signal/15 text-signal-ink font-medium' : 'text-foreground',
										)}>
										<button
											type='button'
											onClick={() => item.action()}
											onMouseEnter={() => setSelectedIndex(idx)}
											className='focus-ring:ring-2 focus-ring:ring-signal/40 flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-md py-0.5 text-left'>
											<Icon
												className={classNames(
													'size-4 shrink-0',
													isSelected ? 'text-signal-ink' : 'text-muted-foreground',
												)}
											/>
											<span className='min-w-0'>
												<span className='block truncate'>{item.label}</span>
												{result?.subtitle ? (
													<span className='text-muted-foreground block truncate font-normal'>
														{result.subtitle}
													</span>
												) : null}
											</span>
										</button>
										{result ? (
											<span className='flex shrink-0 items-center gap-1'>
												<button
													type='button'
													aria-label={`View ${result.title}`}
													title='View'
													onClick={() => viewResult(result)}
													className='hover:bg-accent focus-ring:ring-2 focus-ring:ring-signal/40 grid size-7 cursor-pointer place-items-center rounded-full'>
													<Eye className='size-3.5' />
												</button>
												{result.source.editHref ? (
													<button
														type='button'
														aria-label={`Edit ${result.title}`}
														title='Edit'
														onClick={() => editResult(result)}
														className='hover:bg-accent focus-ring:ring-2 focus-ring:ring-signal/40 grid size-7 cursor-pointer place-items-center rounded-full'>
														<Pencil className='size-3.5' />
													</button>
												) : null}
												<button
													type='button'
													aria-label={`Delete ${result.title}`}
													title='Delete'
													onClick={() => askDelete(result)}
													className='text-destructive-ink hover:bg-destructive/15 focus-ring:ring-2 focus-ring:ring-signal/40 grid size-7 cursor-pointer place-items-center rounded-full'>
													<Trash2 className='size-3.5' />
												</button>
											</span>
										) : null}
										<span className='text-muted-foreground/70 text-caption w-20 shrink-0 text-right font-mono'>
											{item.category}
										</span>
									</div>
								)
							})
						)}
						{searching && items.length > 0 ? (
							<p className='text-muted-foreground px-3 py-2 font-mono text-xs'>
								Searching records…
							</p>
						) : null}
					</div>

					<div className='border-border bg-surface-strong/40 text-muted-foreground text-caption flex items-center justify-between border-t px-4 py-2 font-mono'>
						<div className='flex items-center gap-3'>
							<span>
								<kbd className='border-border bg-surface py-0.2 rounded border px-1'>↑↓</kbd>{' '}
								Navigate
							</span>
							<span>
								<kbd className='border-border bg-surface py-0.2 rounded border px-1'>↵</kbd> Open
							</span>
							<span>
								<kbd className='border-border bg-surface py-0.2 rounded border px-1'>Ctrl ↵</kbd>{' '}
								View
							</span>
							<span>
								<kbd className='border-border bg-surface py-0.2 rounded border px-1'>⇧ Del</kbd>{' '}
								Delete
							</span>
						</div>
						<span>Search everything</span>
					</div>
				</DialogContent>
			</Dialog>
			<ConfirmDialog
				open={pendingDelete !== null}
				onOpenChange={next => {
					if (!next) setPendingDelete(null)
				}}
				title={`Delete ${pendingDelete?.source.label.toLowerCase() ?? 'record'}?`}
				description={`"${pendingDelete?.title ?? ''}" will be removed for good. This cannot be undone.`}
				confirmLabel='Delete'
				onConfirm={confirmDelete}
			/>
		</>
	)
}
