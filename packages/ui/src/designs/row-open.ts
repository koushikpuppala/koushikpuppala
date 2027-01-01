import type { KeyboardEvent, MouseEvent } from 'react'
import type { RowEventLike } from 'types/components'

const INTERACTIVE =
	'button, a, input, textarea, select, [role=switch], [role=menu], [role=menuitem]'

// A row that opens on click must not hijack the controls inside it (the status switch, the row menu).
const fromControl = (event: RowEventLike): boolean => {
	const control = (event.target as Element).closest(INTERACTIVE)

	// Portal content (the row menu) is outside the row in the DOM but still bubbles through it in React.
	return Boolean(control && !control.contains(event.currentTarget))
}

export const rowOpenProps = (onOpen?: () => void) =>
	onOpen
		? {
				tabIndex: 0,
				onClick: (event: MouseEvent<HTMLElement>) => {
					if (!fromControl(event)) onOpen()
				},
				onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
					if (event.key === 'Enter' && event.target === event.currentTarget) onOpen()
				},
			}
		: {}
