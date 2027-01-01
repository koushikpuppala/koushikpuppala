'use client'

import type { ProjectGalleryItem, ProjectGalleryProps } from 'types/components/client'
import { type KeyboardEvent as ReactKeyboardEvent, useState } from 'react'
import Image from 'next/image'
import { ArrowLeft, ArrowRight } from 'components/icons'
import { ProjectVisual } from 'components/projects/project-visual'
import { classNames } from 'utils/classNames'

// The cover is always the first image, so a project with no extra pictures shows just the cover.
const toItems = (project: ProjectGalleryProps['project']): ProjectGalleryItem[] => {
	const cover = project.heroImageUrl || project.imageUrl
	const items: ProjectGalleryItem[] = cover
		? [{ id: 'cover', url: cover, alt: `${project.title} cover` }]
		: []

	for (const item of project.gallery ?? []) {
		if (!item.url || item.url === cover) continue

		items.push({
			id: item.id,
			url: item.url,
			alt: item.altText || item.caption || item.title || project.title,
			caption: item.caption,
		})
	}

	return items
}

const navButton =
	'border-border bg-background/80 text-foreground hover:bg-background focus-ring:outline-2 focus-ring:outline-offset-2 absolute top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full border backdrop-blur transition-colors outline-none'

export const ProjectGallery = ({ project }: ProjectGalleryProps) => {
	const items = toItems(project)
	const [active, setActive] = useState(0)

	if (items.length === 0)
		return (
			<div className='group border-border relative overflow-hidden rounded-b-2xl border-x border-b'>
				<ProjectVisual
					slug={project.slug}
					title={project.title}
					eager
					frame='wide'
					className='aspect-cover w-full'
				/>
			</div>
		)

	const current = items[active] ?? items[0]

	if (!current) return null

	const go = (next: number) => setActive((next + items.length) % items.length)

	const onKeyDown = (event: ReactKeyboardEvent) => {
		if (items.length < 2) return

		if (event.key === 'ArrowRight') {
			event.preventDefault()
			go(active + 1)
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault()
			go(active - 1)
		}
	}

	return (
		// biome-ignore lint/a11y/useSemanticElements: a carousel region has no native element
		<div
			role='group'
			aria-roledescription='carousel'
			aria-label={`${project.title} images`}
			onKeyDown={onKeyDown}>
			<div className='group border-border relative overflow-hidden rounded-b-2xl border-x border-b'>
				<ProjectVisual
					slug={project.slug}
					title={project.title}
					alt={current.alt}
					coverImageUrl={current.url}
					eager={active === 0}
					frame='wide'
					className='aspect-cover w-full'
				/>
				{items.length > 1 ? (
					<>
						<button
							type='button'
							aria-label='Previous image'
							onClick={() => go(active - 1)}
							className={classNames(navButton, 'left-4')}>
							<ArrowLeft className='size-4' />
						</button>
						<button
							type='button'
							aria-label='Next image'
							onClick={() => go(active + 1)}
							className={classNames(navButton, 'right-4')}>
							<ArrowRight className='size-4' />
						</button>
					</>
				) : null}
			</div>

			<p className='sr-only' aria-live='polite'>
				Image {active + 1} of {items.length}
			</p>

			{current.caption ? (
				<p className='text-muted-foreground mt-3 font-mono text-[0.6875rem]'>{current.caption}</p>
			) : null}

			{items.length > 1 ? (
				<ul className='mt-4 flex gap-3 overflow-x-auto pb-1'>
					{items.map((item, i) => (
						<li key={item.id} className='shrink-0'>
							<button
								type='button'
								aria-label={`Show image ${i + 1} of ${items.length}: ${item.alt}`}
								aria-current={i === active ? 'true' : undefined}
								onClick={() => setActive(i)}
								className={classNames(
									'bg-surface-strong focus-ring:outline-2 focus-ring:outline-offset-2 aspect-cover relative block w-28 overflow-hidden rounded-lg border transition-opacity outline-none',
									i === active
										? 'border-signal-solid'
										: 'border-border opacity-70 hover:opacity-100',
								)}>
								<Image
									src={item.url}
									alt=''
									fill
									sizes='112px'
									decoding='async'
									className='object-contain'
								/>
							</button>
						</li>
					))}
				</ul>
			) : null}
		</div>
	)
}
