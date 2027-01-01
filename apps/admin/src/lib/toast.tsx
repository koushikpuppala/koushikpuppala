'use client'

import type { ChildrenProps } from 'types/components'
import type { ToastContextValue, ToastItem, ToastKind } from 'types/components/admin'
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, X } from 'components/icons'
import { IconButton } from 'ui/icon-button'
import { classNames } from 'utils/classNames'

const LIFETIME: Record<ToastKind, number> = { success: 5000, error: 9000 }

const ToastContext = createContext<ToastContextValue>({ notify: () => undefined })

export const ToastProvider = ({ children }: ChildrenProps) => {
	const [toasts, setToasts] = useState<ToastItem[]>([])
	const nextId = useRef(0)

	const dismiss = useCallback(
		(id: number) => setToasts(current => current.filter(toast => toast.id !== id)),
		[],
	)

	const notify = useCallback(
		(kind: ToastKind, message: string) => {
			const id = nextId.current++

			setToasts(current => [...current.slice(-2), { id, kind, message }])
			setTimeout(() => dismiss(id), LIFETIME[kind])
		},
		[dismiss],
	)

	const value = useMemo(() => ({ notify }), [notify])

	return (
		<ToastContext.Provider value={value}>
			{children}
			<div className='z-toast pointer-events-none fixed inset-x-4 top-4 flex flex-col items-end gap-2 sm:left-auto sm:w-96'>
				{toasts.map(toast => (
					<div
						key={toast.id}
						role={toast.kind === 'error' ? 'alert' : 'status'}
						data-glass='raised'
						className={classNames(
							'bg-surface-strong shadow-overlay pointer-events-auto flex w-full items-start gap-3 rounded-lg border p-3 text-sm backdrop-blur-md',
							toast.kind === 'error' ? 'border-destructive/40' : 'border-success/40',
						)}>
						{toast.kind === 'error' ? (
							<AlertCircle className='text-destructive mt-0.5 size-4 shrink-0' />
						) : (
							<CheckCircle2 className='text-success mt-0.5 size-4 shrink-0' />
						)}
						<p className='text-foreground min-w-0 flex-1'>{toast.message}</p>
						<IconButton
							title='Dismiss'
							aria-label='Dismiss notification'
							onClick={() => dismiss(toast.id)}>
							<X />
						</IconButton>
					</div>
				))}
			</div>
		</ToastContext.Provider>
	)
}

export const useToast = () => useContext(ToastContext)
