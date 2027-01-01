import type { SparklineProps } from 'types/components/admin'

const WIDTH = 100
const HEIGHT = 32
const PAD = 2

export const Sparkline = ({ values, label }: SparklineProps) => {
	const max = Math.max(...values, 1)
	const step = values.length > 1 ? WIDTH / (values.length - 1) : WIDTH
	const points = values
		.map((value, index) => `${index * step},${HEIGHT - PAD - (value / max) * (HEIGHT - PAD * 2)}`)
		.join(' ')

	return (
		<svg
			role='img'
			aria-label={label}
			viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
			preserveAspectRatio='none'
			className='text-signal-ink h-8 w-full'>
			<polyline
				points={points}
				fill='none'
				stroke='currentColor'
				strokeWidth='2'
				strokeLinejoin='round'
				strokeLinecap='round'
				vectorEffect='non-scaling-stroke'
			/>
		</svg>
	)
}
