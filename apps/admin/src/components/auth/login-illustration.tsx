// One line drawing for the sign in panel: a stack of page cards with a few small tiles around it,
// resting on a ground line. Strokes use the neutral and accent tokens, so it follows both themes.
// The fills only hide lines behind a shape, and equal the panel surface in each theme.
const PANEL_FILL = 'fill-surface-strong dark:fill-surface'

export const LoginIllustration = () => {
	return (
		<svg
			aria-hidden
			focusable='false'
			viewBox='0 0 590 460'
			fill='none'
			strokeWidth={1}
			strokeLinecap='round'
			strokeLinejoin='round'
			className='h-auto w-full select-none'>
			<g className='stroke-border-strong' strokeDasharray='3 3'>
				<path d='M112 178C145 170 185 200 225 210' vectorEffect='non-scaling-stroke' />
				<path d='M125 310C160 310 190 285 235 275' vectorEffect='non-scaling-stroke' />
				<path d='M370 200C420 185 455 195 480 180' vectorEffect='non-scaling-stroke' />
				<path d='M385 270C420 280 445 285 475 305' vectorEffect='non-scaling-stroke' />
			</g>

			<g className='stroke-input'>
				<path d='M75 95h10M80 90v10' vectorEffect='non-scaling-stroke' />
				<path d='M495 90h10M500 85v10' vectorEffect='non-scaling-stroke' />
				<path d='M525 240h8M529 236v8' vectorEffect='non-scaling-stroke' />
				<path d='M68 238h8M72 234v8' vectorEffect='non-scaling-stroke' />
				<circle cx='160' cy='85' r='2' vectorEffect='non-scaling-stroke' />
				<circle cx='430' cy='75' r='2' vectorEffect='non-scaling-stroke' />
				<circle cx='535' cy='380' r='2' vectorEffect='non-scaling-stroke' />
				<circle cx='65' cy='385' r='2' vectorEffect='non-scaling-stroke' />
			</g>

			<g className='stroke-border-strong'>
				<path d='M165 365l150 80M215 340l150 80M265 315l150 80' vectorEffect='non-scaling-stroke' />
				<path d='M245 445l150-80M195 420l150-80M145 395l150-80' vectorEffect='non-scaling-stroke' />
			</g>

			<g className='stroke-input'>
				<path d='M45 438h500M40 435v6M550 435v6' vectorEffect='non-scaling-stroke' />
			</g>

			<g className='stroke-border-strong' transform='translate(18 38)'>
				<path
					d='M190 260l175-90 105 55-175 90zM190 260l105 55v6l-105-55zM295 315l175-90v6l-175 90z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
			</g>

			<g className='stroke-border-strong' transform='translate(9 19)'>
				<path
					d='M190 240l175-90 105 55-175 90zM190 240l105 55v6l-105-55zM295 295l175-90v6l-175 90z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M225 235l85-43' strokeDasharray='2 2' vectorEffect='non-scaling-stroke' />
			</g>

			<g className='stroke-input'>
				<path
					d='M190 220l175-90 105 55-175 90zM190 220l105 55v6l-105-55zM295 275l175-90v6l-175 90z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M202 214l175-90' vectorEffect='non-scaling-stroke' />
				<circle cx='220' cy='205' r='2.25' vectorEffect='non-scaling-stroke' />
				<circle cx='228' cy='201' r='2.25' vectorEffect='non-scaling-stroke' />
				<path d='M214 222l70-36v-16l-70 36z' vectorEffect='non-scaling-stroke' />
				<path d='M220 230l58-30' vectorEffect='non-scaling-stroke' />
				<path d='M300 178l70-36 40 21-70 36z' vectorEffect='non-scaling-stroke' />
				<path d='M318 185l16-19 16 15 18-19 20 13' vectorEffect='non-scaling-stroke' />
				<path
					d='M240 252l30-15 12 6-30 15zM290 240l30-15 12 6-30 15zM340 228l30-15 12 6-30 15z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M298 240l16-8M348 228l16-8' vectorEffect='non-scaling-stroke' />
			</g>

			<g className='stroke-border-strong'>
				<path d='M220 236l45-23M220 242l30-15' vectorEffect='non-scaling-stroke' />
			</g>

			<g className='stroke-signal'>
				<circle cx='212' cy='209' r='2.25' vectorEffect='non-scaling-stroke' />
				<path d='M244 193l76-39' vectorEffect='non-scaling-stroke' />
				<circle cx='360' cy='154' r='3.5' vectorEffect='non-scaling-stroke' />
				<path d='M248 252l16-8' vectorEffect='non-scaling-stroke' />
			</g>

			<g transform='translate(68 140)'>
				<path
					d='M0 48l56-29 30 16-56 29zM56 19l-10 5 12 6z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M14 50l40-20' className='stroke-input' vectorEffect='non-scaling-stroke' />
				<path
					d='M16 55l44-22M18 60l30-15'
					className='stroke-border-strong'
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M12 44l26-14' className='stroke-signal' vectorEffect='non-scaling-stroke' />
			</g>

			<g transform='translate(74 280)'>
				<path
					d='M0 32l54-28 28 15-54 28z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M0 32l41-5 41-8' className='stroke-input' vectorEffect='non-scaling-stroke' />
				<path d='M41 27l-13 20' className='stroke-border-strong' vectorEffect='non-scaling-stroke' />
				<circle cx='70' cy='12' r='3.5' className='stroke-signal' vectorEffect='non-scaling-stroke' />
			</g>

			<g transform='translate(442 148)'>
				<path
					d='M0 34l58-30 32 16-58 30z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M15 36l23-16 16 10 18-12 8 6' className='stroke-input' vectorEffect='non-scaling-stroke' />
				<circle cx='34' cy='16' r='3' className='stroke-signal' vectorEffect='non-scaling-stroke' />
			</g>

			<g transform='translate(438 288)'>
				<path
					d='M0 26l60-26 32 16-60 26z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M15 25l17-7 6-10 8 20 8-16 8 5 14-7'
					className='stroke-signal'
					vectorEffect='non-scaling-stroke'
				/>
			</g>
		</svg>
	)
}
