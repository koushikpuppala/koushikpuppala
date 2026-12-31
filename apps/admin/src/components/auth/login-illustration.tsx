// One line drawing for the sign in panel: a stack of three isometric slabs with a page on top, four small
// tiles around it and a grid under it, resting on a ground line. Every point comes from one isometric
// projection, so the edges line up. Strokes use the neutral and accent tokens, so it follows both themes.
// The fills only hide lines behind a shape, and equal the panel surface in each theme.
const PANEL_FILL = 'fill-surface-strong dark:fill-surface'

export const LoginIllustration = () => {
	return (
		<svg
			aria-hidden
			focusable='false'
			viewBox='0 0 600 460'
			fill='none'
			strokeWidth={1}
			strokeLinecap='round'
			strokeLinejoin='round'
			className='h-auto w-full select-none'>
			<g className='stroke-border-strong' opacity='0.55'>
				<path
					d='M275 186L75 286M337.5 217.2L137.5 317.2M400 248.5L200 348.5M462.5 279.8L262.5 379.8M525 311L325 411M275 186L525 311M225 211L475 336M175 236L425 361M125 261L375 386M75 286L325 411'
					vectorEffect='non-scaling-stroke'
				/>
			</g>
			<g className='stroke-input'>
				<path d='M60 436h480M56 432v8M544 432v8' vectorEffect='non-scaling-stroke' />
			</g>
			<g className='stroke-border-strong' strokeDasharray='3 3'>
				<path
					d='M118 148L135 180M124 278L135 256M462 129L465 205M467 269L325 351'
					vectorEffect='non-scaling-stroke'
				/>
			</g>
			<g className='stroke-input'>
				<path
					d='M47 70h10M52 65v10M543 64h10M548 59v10M561 214h10M566 209v10M35 214h10M40 209v10'
					vectorEffect='non-scaling-stroke'
				/>
				<circle cx='150' cy='64' r='2' vectorEffect='non-scaling-stroke' />
				<circle cx='440' cy='52' r='2' vectorEffect='non-scaling-stroke' />
				<circle cx='560' cy='396' r='2' vectorEffect='non-scaling-stroke' />
				<circle cx='44' cy='396' r='2' vectorEffect='non-scaling-stroke' />
			</g>
			<g className='stroke-border-strong'>
				<path
					d='M275 186L465 281L325 351L135 256z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M135 256L325 351L325 361L135 266z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M465 281L325 351L325 361L465 291z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M275 200L437 281L325 337L163 256z'
					className={'stroke-border-strong'}
					vectorEffect='non-scaling-stroke'
				/>
			</g>
			<g className='stroke-border-strong'>
				<path
					d='M275 148L465 243L325 313L135 218z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M135 218L325 313L325 323L135 228z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M465 243L325 313L325 323L465 253z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M271 168L425 245M255 176L367 232M239 184L381 255'
					className={'stroke-border-strong'}
					vectorEffect='non-scaling-stroke'
				/>
			</g>
			<g className='stroke-input'>
				<path
					d='M275 110L465 205L325 275L135 180z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M135 180L325 275L325 285L135 190z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M465 205L325 275L325 285L465 215z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M275 124L437 205L419 214L257 133z' vectorEffect='non-scaling-stroke' />
				<circle cx='276' cy='133.5' r='1.8' vectorEffect='non-scaling-stroke' />
				<circle cx='284' cy='137.5' r='1.8' vectorEffect='non-scaling-stroke' />
				<circle cx='292' cy='141.5' r='1.8' vectorEffect='non-scaling-stroke' />
				<path d='M245 139L327 180L259 214L177 173z' vectorEffect='non-scaling-stroke' />
				<path d='M193 173L237 169L237 183L283 178L265 203' vectorEffect='non-scaling-stroke' />
				<path
					d='M337 185L407 220L395 226L325 191z'
					className={'stroke-border-strong'}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M313 197L367 224M301 203L341 223M289 209L337 233'
					className={'stroke-border-strong'}
					vectorEffect='non-scaling-stroke'
				/>
				<path
					d='M277 215L311 232L297 239L263 222z'
					className={PANEL_FILL}
					vectorEffect='non-scaling-stroke'
				/>
				<path d='M321 237L347 250L333 257L307 244z' vectorEffect='non-scaling-stroke' />
			</g>
			<g className='stroke-signal'>
				<path d='M322 156.5L412 201.5' vectorEffect='non-scaling-stroke' />
				<circle cx='305' cy='177' r='3' vectorEffect='non-scaling-stroke' />
				<path d='M276 221.5L296 231.5' vectorEffect='non-scaling-stroke' />
			</g>
			<g>
				<path
					d='M62 120L118 148L80 167L24 139z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<g className='stroke-input'>
					<path
						d='M46 138L82 156'
						className={'stroke-border-strong'}
						vectorEffect='non-scaling-stroke'
					/>
					<path
						d='M54 134L80 147'
						className={'stroke-border-strong'}
						vectorEffect='non-scaling-stroke'
					/>
				</g>
				<g className='stroke-signal'>
					<path d='M62 130L82 140' vectorEffect='non-scaling-stroke' />
				</g>
			</g>
			<g>
				<path
					d='M64 250L124 280L84 300L24 270z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<g className='stroke-input'>
					<path
						d='M64 250L74 275L124 280'
						className={'stroke-input'}
						vectorEffect='non-scaling-stroke'
					/>
				</g>
				<g className='stroke-signal'>
					<circle cx='86' cy='291' r='3' vectorEffect='non-scaling-stroke' />
				</g>
			</g>
			<g>
				<path
					d='M500 110L560 140L522 159L462 129z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<g className='stroke-input'>
					<path
						d='M478 129L502 129L506 137L532 136L530 147'
						className={'stroke-input'}
						vectorEffect='non-scaling-stroke'
					/>
				</g>
				<g className='stroke-signal'>
					<circle cx='532' cy='136' r='2.5' vectorEffect='non-scaling-stroke' />
				</g>
			</g>
			<g>
				<path
					d='M505 250L567 281L527 301L465 270z'
					className={`stroke-input ${PANEL_FILL}`}
					vectorEffect='non-scaling-stroke'
				/>
				<g className='stroke-input'></g>
				<g className='stroke-signal'>
					<path
						d='M491 263L503 269L521 266L505 282L529 278L533 284L541 288'
						vectorEffect='non-scaling-stroke'
					/>
				</g>
			</g>
		</svg>
	)
}
