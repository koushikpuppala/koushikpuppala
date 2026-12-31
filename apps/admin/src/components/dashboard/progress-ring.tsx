import type { ProgressRingProps } from 'types/components/admin'

export const ProgressRing = ({ value, label }: ProgressRingProps) => (
	<div className='relative size-24 shrink-0'>
		<svg role='img' aria-label={label} viewBox='0 0 36 36' className='size-full -rotate-90'>
			<circle cx='18' cy='18' r='15.9155' fill='none' strokeWidth='3' className='stroke-border' />
			<circle
				cx='18'
				cy='18'
				r='15.9155'
				fill='none'
				strokeWidth='3'
				strokeLinecap='round'
				strokeDasharray={`${value} 100`}
				className='stroke-signal motion-safe:transition-[stroke-dasharray] motion-safe:duration-700'
			/>
		</svg>
		<span
			aria-hidden
			className='text-subheading text-foreground absolute inset-0 grid place-items-center font-semibold tabular-nums'>
			{value}%
		</span>
	</div>
)
