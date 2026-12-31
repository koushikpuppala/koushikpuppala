'use client'

import type { RowMenuPosition, RowMenuProps } from 'types/components/admin'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MoreHorizontal, Pencil, Trash2 } from 'components/icons'
import { IconButton } from 'ui/icon-button'

const PANEL_HEIGHT = 96
const GAP = 6

export const RowMenu = ({ label, onEdit, onDelete, deleteReason }: RowMenuProps) => {
	const [position, setPosition] = useState<RowMenuPosition | null>(null)
	const trigger = useRef<HTMLButtonElement>(null)
	const panel = useRef<HTMLDivElement>(null)
	const close = useCallback(() => setPosition(null), [])

	// The table frame clips overflow, so the panel is fixed to the page and placed from the button.
	const open = () => {
		const box = trigger.current?.getBoundingClientRect()

		if (!box) return

		const below = box.bottom + GAP + PANEL_HEIGHT <= window.innerHeight

		setPosition({
			top: below ? box.bottom + GAP : box.top - GAP - PANEL_HEIGHT,
			right: window.innerWidth - box.right,
		})
	}

	useEffect(() => {
		if (!position) return

		const onMouseDown = (event: MouseEvent) => {
			const target = event.target as Node

			if (!panel.current?.contains(target) && !trigger.current?.contains(target)) close()
		}
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== 'Escape') return

			close()
			trigger.current?.focus()
		}

		document.addEventListener('mousedown', onMouseDown)
		document.addEventListener('keydown', onKeyDown)
		window.addEventListener('resize', close)
		window.addEventListener('scroll', close, true)

		return () => {
			document.removeEventListener('mousedown', onMouseDown)
			document.removeEventListener('keydown', onKeyDown)
			window.removeEventListener('resize', close)
			window.removeEventListener('scroll', close, true)
		}
	}, [position, close])

	useEffect(() => {
		if (position) panel.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus()
	}, [position])

	const pick = (action?: () => void) => () => {
		close()
		action?.()
	}

	return (
		<>
			<IconButton
				ref={trigger}
				title='Actions'
				aria-label={`Actions for ${label}`}
				aria-haspopup='menu'
				aria-expanded={position !== null}
				onClick={() => (position ? close() : open())}>
				<MoreHorizontal />
			</IconButton>
			{position
				? createPortal(
						<div
							ref={panel}
							role='menu'
							aria-label={`Actions for ${label}`}
							style={{ top: position.top, right: position.right }}
							className='border-border bg-surface shadow-overlay fixed z-50 w-36 rounded-xl border p-1.5 text-xs'>
							{onEdit && (
								<button
									type='button'
									role='menuitem'
									onClick={pick(onEdit)}
									className='text-foreground hover:bg-accent focus-ring:ring-2 focus-ring:ring-ring flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none'>
									<Pencil className='text-muted-foreground size-3.5' />
									<span>Edit</span>
								</button>
							)}
							{onDelete && (
								<button
									type='button'
									role='menuitem'
									disabled={Boolean(deleteReason)}
									title={deleteReason ?? undefined}
									onClick={pick(onDelete)}
									className='text-destructive hover:bg-destructive/10 focus-ring:ring-2 focus-ring:ring-ring flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none disabled:cursor-not-allowed disabled:opacity-50'>
									<Trash2 className='size-3.5' />
									<span>{deleteReason ? `Delete. ${deleteReason}` : 'Delete'}</span>
								</button>
							)}
						</div>,
						document.body,
					)
				: null}
		</>
	)
}
