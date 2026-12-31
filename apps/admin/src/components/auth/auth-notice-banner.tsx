import type { AuthNoticeBannerProps } from 'types/components/admin'
import { AlertCircle, AlertTriangle, Clock, RefreshCw } from 'components/icons'
import { Button } from 'ui/button'
import { classNames } from 'utils/classNames'

const LOOK = {
	refused: { Icon: AlertCircle, tone: 'border-destructive/30 bg-destructive/10 text-destructive-ink' },
	ended: { Icon: Clock, tone: 'border-border bg-surface-strong text-foreground' },
	unavailable: { Icon: AlertTriangle, tone: 'border-warning/30 bg-warning/10 text-warning-ink' },
}

const RETURN_LINE = 'Sign in again to go back to the page you were on.'

export const AuthNoticeBanner = ({
	notice,
	returnLine,
	onRetry,
	retryDisabled,
}: AuthNoticeBannerProps) => {
	const { Icon, tone } = LOOK[notice.kind]
	const detail = [notice.detail, notice.kind === 'ended' && returnLine ? RETURN_LINE : null]
		.filter(Boolean)
		.join(' ')

	return (
		<div
			role={notice.kind === 'ended' ? 'status' : 'alert'}
			className={classNames('flex items-start gap-2.5 rounded-lg border p-3', tone)}>
			<Icon aria-hidden className='mt-0.5 size-4 shrink-0' />
			<div className='min-w-0 flex-1'>
				<p className='text-body font-medium'>{notice.title}</p>
				{detail ? <p className='text-small mt-0.5'>{detail}</p> : null}
			</div>
			{notice.kind === 'unavailable' ? (
				<Button
					type='button'
					variant='ghost'
					size='sm'
					disabled={retryDisabled}
					onClick={onRetry}
					className='text-signal-ink -my-1 shrink-0'>
					<RefreshCw aria-hidden className='size-3.5' />
					Try again
				</Button>
			) : null}
		</div>
	)
}
