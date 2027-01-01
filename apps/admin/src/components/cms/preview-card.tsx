import type { PreviewCardProps } from 'types/components/admin'

export const PreviewCard = ({ children }: PreviewCardProps) => (
	<section
		aria-label='Preview'
		className='border-border bg-surface space-y-3 rounded-md border p-5'>
		<div className='flex items-baseline justify-between gap-3'>
			<h2 className='text-foreground text-subheading font-semibold'>Preview</h2>
			<span className='text-muted-foreground text-caption'>Approximate</span>
		</div>
		<div className='border-border bg-background space-y-3 rounded-md border p-4'>{children}</div>
		<p className='text-muted-foreground text-caption'>
			Shows what you have typed. The live page uses its own fonts and spacing.
		</p>
	</section>
)
