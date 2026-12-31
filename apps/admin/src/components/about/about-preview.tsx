import type { AboutPreviewProps } from 'types/components/admin'
import Image from 'next/image'
import { Check } from 'components/icons'
import { hideBrokenImage } from 'lib/hide-broken-image'

export const AboutPreview = ({ content }: AboutPreviewProps) => {
	const highlights = content.highlights.filter(Boolean)
	const stats = Array.isArray(content.stats) ? content.stats.filter(stat => stat.value) : []
	const empty =
		!content.title && !content.leadStatement && !content.content && !content.profileImageUrl

	if (empty && highlights.length === 0 && stats.length === 0)
		return <p className='text-muted-foreground text-small'>Start typing to see the page.</p>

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
			{content.leadStatement ? (
				<p className='text-foreground text-body font-medium'>{content.leadStatement}</p>
			) : null}
			{content.content ? (
				<p className='text-muted-foreground text-small line-clamp-5'>{content.content}</p>
			) : null}
			{highlights.length > 0 ? (
				<ul className='space-y-1.5'>
					{highlights.map(highlight => (
						<li key={highlight} className='text-small flex gap-2'>
							<Check aria-hidden className='text-success-ink mt-0.5 size-4 shrink-0' />
							<span>{highlight}</span>
						</li>
					))}
				</ul>
			) : null}
			{stats.length > 0 ? (
				<ul className='grid grid-cols-2 gap-2'>
					{stats.map(stat => (
						<li
							key={`${stat.label}-${stat.value}`}
							className='border-border rounded-md border px-3 py-2'>
							<p className='text-foreground text-body font-semibold'>{stat.value}</p>
							<p className='text-muted-foreground text-caption'>{stat.label}</p>
						</li>
					))}
				</ul>
			) : null}
		</>
	)
}
