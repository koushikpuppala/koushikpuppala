import type { HomePreviewProps } from 'types/components/admin'
import Image from 'next/image'
import { Badge } from 'components/ui/badge'
import { hideBrokenImage } from 'lib/hide-broken-image'

const CTA = 'h-control-sm text-small inline-flex items-center rounded-full px-3'

export const HomePreview = ({ content }: HomePreviewProps) => {
	const subtitles = content.subtitles.filter(Boolean)
	const skills = content.featuredSkills.filter(Boolean)
	const empty =
		!content.title && !content.content && subtitles.length === 0 && !content.profileImageUrl

	if (empty)
		return <p className='text-muted-foreground text-small'>Start typing to see the hero.</p>

	return (
		<>
			{content.profileImageUrl ? (
				<div className='bg-surface-strong relative size-24 overflow-hidden rounded-md'>
					<Image
						src={content.profileImageUrl}
						alt=''
						fill
						sizes='96px'
						className='object-cover'
						onError={hideBrokenImage}
					/>
				</div>
			) : null}
			{content.title ? (
				<p className='text-foreground text-title font-semibold'>{content.title}</p>
			) : null}
			{subtitles.length > 0 ? (
				<ul className='flex flex-wrap gap-1.5'>
					{subtitles.map(subtitle => (
						<li key={subtitle}>
							<Badge variant='outline'>{subtitle}</Badge>
						</li>
					))}
				</ul>
			) : null}
			{content.content ? (
				<p className='text-muted-foreground text-small line-clamp-5'>{content.content}</p>
			) : null}
			{content.ctaLabel || content.secondaryCtaLabel ? (
				<div className='flex flex-wrap gap-2'>
					{content.ctaLabel ? (
						<span className={`${CTA} bg-signal-solid text-signal-foreground font-medium`}>
							{content.ctaLabel}
						</span>
					) : null}
					{content.secondaryCtaLabel ? (
						<span className={`${CTA} border-border text-foreground border`}>
							{content.secondaryCtaLabel}
						</span>
					) : null}
				</div>
			) : null}
			{skills.length > 0 ? (
				<ul className='flex flex-wrap gap-1.5'>
					{skills.map(skill => (
						<li key={skill}>
							<Badge variant='secondary'>{skill}</Badge>
						</li>
					))}
				</ul>
			) : null}
		</>
	)
}
