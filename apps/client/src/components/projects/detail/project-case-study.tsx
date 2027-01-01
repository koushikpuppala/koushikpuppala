import type { ProjectCaseStudyProps } from 'types/components/client'
import { Reveal } from 'components/primitives/motion'

export const ProjectCaseStudy = ({ project }: ProjectCaseStudyProps) => {
	const paragraphs = (
		project.caseStudy ? project.caseStudy.split('\n') : project.descriptions
	).filter(Boolean)

	return (
		<div className='lg:col-span-7 xl:col-span-8'>
			<Reveal className='flex items-center gap-4'>
				<span className='text-eyebrow whitespace-nowrap'>Case study</span>
				<span className='bg-border h-px flex-1' />
			</Reveal>
			<article className='mt-8 space-y-6'>
				{paragraphs.map((paragraph, i) => (
					<Reveal key={paragraph.slice(0, 32)} delay={i * 55}>
						<p className='text-muted-foreground max-w-2xl text-[1.0625rem] leading-[1.8]'>
							{paragraph}
						</p>
					</Reveal>
				))}
			</article>
		</div>
	)
}
