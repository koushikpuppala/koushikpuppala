import type { SyntheticEvent } from 'react'

// A thumbnail whose file is missing from the CDN would show its alt text. Hiding it leaves the placeholder icon behind it.
export const hideBrokenImage = (event: SyntheticEvent<HTMLImageElement>) => {
	event.currentTarget.style.display = 'none'
}
