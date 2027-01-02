import type { ProjectCaseStudyProps } from 'types/components/client'
import { parseCaseStudy } from 'lib/case-study'
import { Reveal } from 'components/primitives/motion'

export const ProjectCaseStudy = ({ project }: ProjectCaseStudyProps) => {
	const blocks = parseCaseStudy(project.caseStudy)
	const built = project.descriptions.filter(Boolean)

	return (
		<div className='lg:col-span-7 xl:col-span-8'>
			<Reveal className='flex items-center gap-4'>
				<span className='text-eyebrow whitespace-nowrap'>Case study</span>
				<span className='bg-border h-px flex-1' />
			</Reveal>
			<article className='mt-8 space-y-6'>
				{blocks.map((block, i) =>
					block.kind === 'heading' ? (
						<Reveal key={block.key} delay={i * 40}>
							<h2 className='font-display text-foreground mt-10 text-2xl tracking-tight first:mt-0'>
								{block.text}
							</h2>
						</Reveal>
					) : (
						<Reveal key={block.key} delay={i * 40}>
							<p className='text-muted-foreground max-w-2xl text-[1.0625rem] leading-[1.8]'>
								{block.text}
							</p>
						</Reveal>
					),
				)}
				{built.length ? (
					<Reveal>
						<h2 className='font-display text-foreground mt-10 text-2xl tracking-tight'>
							What I built
						</h2>
						<ul className='mt-5 max-w-2xl space-y-4'>
							{built.map(item => (
								<li
									key={item.slice(0, 32)}
									className='text-muted-foreground flex gap-3 text-[1.0625rem] leading-[1.8]'>
									<span aria-hidden className='bg-signal mt-3 size-1.5 shrink-0 rounded-full' />
									<span>{item}</span>
								</li>
							))}
						</ul>
					</Reveal>
				) : null}
			</article>
		</div>
	)
}
