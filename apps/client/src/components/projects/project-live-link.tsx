import type { ProjectLiveLinkProps } from 'types/components/client'
import Link from 'next/link'
import { ExternalLink } from 'components/icons'

// Sits above the stretched case study link of a project row, so it stays clickable on its own.
export const ProjectLiveLink = ({ url, title }: ProjectLiveLinkProps) => (
	<Link
		href={url}
		target='_blank'
		rel='noopener noreferrer'
		aria-label={`Visit the ${title} live site`}
		className='text-muted-foreground hover:text-foreground focus-ring:outline-2 focus-ring:outline-offset-4 relative z-10 inline-flex items-center gap-1.5 text-sm font-medium transition-colors outline-none'>
		Visit site <ExternalLink className='size-3.5' />
	</Link>
)
