'use client'

import type {
	FeaturedProjectRowProps,
	ProjectListRowProps,
	SupportingProjectsProps,
} from 'types/components/client'
import { useCallback, useRef, useState, type MouseEvent } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'components/icons'
import {
	AnimatePresence,
	useMotionValue,
	useReducedMotion,
	useScroll,
	useSpring,
	useTransform,
} from 'motion/react'
import { div as MotionDiv } from 'motion/react-m'
import { Chip } from 'components/primitives/layout'
import { Reveal } from 'components/primitives/motion'
import { ProjectVisual } from 'components/projects/project-visual'
import { ProjectLiveLink } from 'components/projects/project-live-link'
import { splitTitle } from 'lib/format'
import { classNames } from 'utils/classNames'
import type { PublishedProject } from 'types/models'

export const FeaturedProjectRow = ({
	project,
	index,
	flip = false,
	eager = false,
}: FeaturedProjectRowProps) => {
	const { main, sub } = splitTitle(project.title)
	const number = String(index + 1).padStart(2, '0')
	const ref = useRef<HTMLDivElement>(null)
	const reduced = useReducedMotion()
	const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
	const y = useTransform(scrollYProgress, [0, 1], ['-3.5%', '3.5%'])

	return (
		<article ref={ref} className='group relative'>
			<div>
				<Reveal>
					<div className='text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[0.6875rem] tracking-[0.18em] uppercase'>
						<span className='text-signal-ink'>{number}</span>
						<span className='bg-border-strong h-px w-10' aria-hidden />
						<span>{(project.tags || []).join(' · ')}</span>
						<span className='numeric ml-auto hidden sm:inline'>
							{project.technologies.length} technologies
						</span>
					</div>
				</Reveal>

				<Reveal delay={60}>
					<h3 className='text-display mt-5 text-[2.15rem] leading-[0.95] sm:text-[3rem] lg:text-[3.75rem]'>
						<Link
							href={`/projects/${project.slug}`}
							className='link-underline focus-ring:outline-2 focus-ring:outline-offset-4 inline outline-none'>
							{main}
						</Link>
					</h3>
				</Reveal>
				{sub ? (
					<Reveal delay={90}>
						<p className='font-display text-muted-foreground mt-3 max-w-2xl text-base sm:text-lg'>
							{sub}
						</p>
					</Reveal>
				) : null}

				<div
					className={classNames(
						'mt-9 grid items-end gap-8 lg:mt-12 lg:grid-cols-12 lg:gap-12',
						flip && 'lg:[&>*:first-child]:order-2',
					)}>
					<Reveal from={flip ? 'right' : 'left'} className='lg:col-span-7 xl:col-span-8'>
						<Link
							href={`/projects/${project.slug}`}
							tabIndex={-1}
							aria-hidden
							className='border-border relative block overflow-hidden rounded-2xl border'>
							<MotionDiv {...(reduced ? {} : { style: { y } })} className='will-change-transform'>
								<ProjectVisual
									slug={project.slug}
									title={project.title}
									coverImageUrl={project.heroImageUrl || project.imageUrl}
									eager={eager}
									index={`Fig. ${number}`}
									className='aspect-cover w-full'
								/>
							</MotionDiv>

							<span
								className='ring-foreground/5 group-hover:ring-signal/40 pointer-events-none absolute inset-0 rounded-2xl ring-1 transition-shadow duration-700 ring-inset'
								aria-hidden
							/>
							<span
								className='border-signal/0 group-hover:border-signal/70 pointer-events-none absolute top-4 left-4 size-4 border-t border-l transition-colors duration-500'
								aria-hidden
							/>
							<span
								className='border-signal/0 group-hover:border-signal/70 pointer-events-none absolute right-4 bottom-4 size-4 border-r border-b transition-colors duration-500'
								aria-hidden
							/>
							<span
								className='bg-signal-solid text-signal-foreground pointer-events-none absolute right-5 bottom-5 grid size-11 translate-y-2 place-items-center rounded-full opacity-0 transition-[opacity,transform] duration-500 ease-(--ease-out-expo) group-hover:translate-y-0 group-hover:opacity-100'
								aria-hidden>
								<ArrowUpRight className='size-5' />
							</span>
						</Link>
					</Reveal>

					<Reveal delay={90} from={flip ? 'left' : 'right'} className='lg:col-span-5 xl:col-span-4'>
						<p className='text-muted-foreground leading-relaxed'>{project.shortDescription}</p>

						<div className='mt-6 flex flex-wrap gap-1.5'>
							{project.technologies.slice(0, 5).map(tech => (
								<Chip key={tech} tone='outline'>
									{tech}
								</Chip>
							))}
						</div>

						<div className='mt-7 flex flex-wrap items-center gap-x-6 gap-y-3'>
							<Link
								href={`/projects/${project.slug}`}
								className='text-foreground focus-ring:outline-2 focus-ring:outline-offset-4 inline-flex items-center gap-2 text-sm font-medium outline-none'>
								Read the case study
								<ArrowUpRight className='arrow-slide text-signal-ink size-4' />
							</Link>
							{project.liveUrl ? (
								<ProjectLiveLink url={project.liveUrl} title={project.title} />
							) : null}
						</div>
					</Reveal>
				</div>
			</div>
		</article>
	)
}

const ProjectListRow = ({ project, index, onEnter, onLeave }: ProjectListRowProps) => {
	const { main } = splitTitle(project.title)
	const number = String(index).padStart(2, '0')

	return (
		<Reveal delay={index * 45}>
			{/* biome-ignore lint/a11y/noStaticElementInteractions: the link inside reports focus and hover for the preview */}
			<div
				onMouseEnter={() => onEnter?.(project)}
				onMouseLeave={() => onLeave?.()}
				onFocus={() => onEnter?.(project)}
				onBlur={() => onLeave?.()}
				className='group border-border relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 border-b py-6 transition-colors duration-500 sm:gap-6 sm:py-7'>
				<span
					className='bg-surface absolute inset-x-0 -inset-y-px -z-10 scale-y-90 rounded-lg opacity-0 transition-[opacity,transform] duration-500 ease-(--ease-out-expo) group-hover:scale-y-100 group-hover:opacity-100'
					aria-hidden
				/>
				<span className='text-signal-ink pl-0 font-mono text-[0.6875rem] sm:pl-4'>{number}</span>
				<span className='min-w-0'>
					<span className='flex flex-wrap items-baseline gap-x-3 gap-y-1'>
						<Link
							href={`/projects/${project.slug}`}
							className='font-display text-foreground focus-ring:outline-2 focus-ring:outline-offset-4 text-lg font-medium tracking-tight outline-none after:absolute after:inset-0 sm:text-xl'>
							<span className='inline-block transition-transform duration-500 ease-(--ease-out-expo) group-hover:translate-x-1'>
								{main}
							</span>
						</Link>
						<span className='text-muted-foreground font-mono text-[0.6875rem]'>
							{project.technologies.slice(0, 3).join(' · ')}
						</span>
					</span>
					<span className='text-muted-foreground mt-1.5 block truncate text-sm'>
						{project.shortDescription}
					</span>
				</span>
				<span className='flex items-center gap-4 sm:mr-4'>
					{project.liveUrl ? <ProjectLiveLink url={project.liveUrl} title={project.title} /> : null}
					<span
						className='border-border text-muted-foreground group-hover:border-signal-solid group-hover:bg-signal-solid group-hover:text-signal-foreground grid size-9 shrink-0 place-items-center rounded-full border transition-[color,background-color,border-color] duration-500'
						aria-hidden>
						<ArrowUpRight className='size-4' />
					</span>
				</span>
			</div>
		</Reveal>
	)
}

export const SupportingProjects = ({
	projects,
	startIndex = 1,
	className,
}: SupportingProjectsProps) => {
	const reduced = useReducedMotion()
	const [hovered, setHovered] = useState<PublishedProject | null>(null)
	const x = useMotionValue(0)
	const yv = useMotionValue(0)
	const springX = useSpring(x, { stiffness: 220, damping: 26, mass: 0.4 })
	const springY = useSpring(yv, { stiffness: 220, damping: 26, mass: 0.4 })

	const onMove = useCallback(
		(event: MouseEvent<HTMLDivElement>) => {
			x.set(event.clientX + 24)
			yv.set(event.clientY - 90)
		},
		[x, yv],
	)

	const fine =
		typeof window !== 'undefined' && window.matchMedia?.('(pointer: fine)').matches === true
	const enabled = fine && !reduced
	return (
		// biome-ignore lint/a11y/noStaticElementInteractions: tracking cursor coordinates for preview tooltip
		<div className={classNames('relative', className)} onMouseMove={enabled ? onMove : undefined}>
			{projects.map((project, i) => (
				<ProjectListRow
					key={project.id}
					project={project}
					index={startIndex + i}
					{...(enabled ? { onEnter: setHovered, onLeave: () => setHovered(null) } : {})}
				/>
			))}

			<AnimatePresence>
				{enabled && hovered ? (
					<MotionDiv
						key={hovered.id}
						aria-hidden
						initial={{ opacity: 0, scale: 0.94 }}
						animate={{ opacity: 1, scale: 1 }}
						exit={{ opacity: 0, scale: 0.96 }}
						transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
						style={{ x: springX, y: springY }}
						className='border-border pointer-events-none fixed top-0 left-0 z-40 hidden w-56 overflow-hidden rounded-xl border shadow-(--shadow-lift) lg:block'>
						<ProjectVisual
							slug={hovered.slug}
							title={hovered.title}
							coverImageUrl={hovered.heroImageUrl || hovered.imageUrl}
							className='aspect-cover w-full'
						/>
					</MotionDiv>
				) : null}
			</AnimatePresence>
		</div>
	)
}
