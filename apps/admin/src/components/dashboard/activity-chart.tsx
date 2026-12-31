import type { ActivityChartProps } from 'types/components/admin'
import { Skeleton } from 'ui/skeleton'
import { Activity } from 'components/icons'
import { DashboardPanel } from 'components/dashboard/dashboard-panel'
import { hasChanges, peak, totalOf } from 'lib/activity-days'

const share = (value: number, max: number) => (max === 0 ? 0 : Math.max(4, (value / max) * 100))

export const ActivityChart = ({ block }: ActivityChartProps) => {
	const days = block.data ?? []
	const max = peak(days)
	const withChanges = hasChanges(days)
	const changes = totalOf(days, 'changes')
	const messages = totalOf(days, 'messages')
	const summary = `${withChanges ? `${changes} ${changes === 1 ? 'change' : 'changes'} and ` : ''}${messages} ${messages === 1 ? 'message' : 'messages'} in the last ${days.length} days`

	return (
		<DashboardPanel
			fill
			title='Activity'
			icon={<Activity aria-hidden className='size-4' />}
			action={
				<ul className='text-caption text-muted-foreground flex items-center gap-4'>
					{withChanges ? (
						<li className='flex items-center gap-1.5'>
							<span aria-hidden className='bg-signal size-2 rounded-full' />
							Changes
						</li>
					) : null}
					<li className='flex items-center gap-1.5'>
						<span aria-hidden className='bg-success size-2 rounded-full' />
						Messages
					</li>
				</ul>
			}
			status={block.status}
			refreshing={block.refreshing}
			errorLabel="Couldn't load activity"
			onRetry={block.reload}
			skeleton={<Skeleton className='h-32 w-full' />}>
			{max === 0 ? (
				<p className='text-small text-muted-foreground py-10 text-center'>
					No changes or messages in the last {days.length} days
				</p>
			) : (
				<>
					<div role='img' aria-label={summary} className='flex max-h-56 min-h-32 flex-1'>
						<ol className='grid w-full grid-cols-14 gap-1 sm:gap-2'>
							{days.map(day => (
								<li
									key={day.date}
									title={`${day.label}: ${day.changes === null ? '' : `${day.changes} changes, `}${day.messages} messages`}
									className='flex flex-col justify-end gap-1.5'>
									<div className='flex flex-1 items-end justify-center gap-1'>
										{day.changes === null ? null : (
											<span
												className='bg-signal w-full max-w-3 rounded-t-sm motion-safe:transition-[height] motion-safe:duration-500'
												style={{
													height: `${share(day.changes, max)}%`,
													opacity: day.changes ? 1 : 0.15,
												}}
											/>
										)}
										<span
											className='bg-success w-full max-w-3 rounded-t-sm motion-safe:transition-[height] motion-safe:duration-500'
											style={{
												height: `${share(day.messages, max)}%`,
												opacity: day.messages ? 1 : 0.15,
											}}
										/>
									</div>
									<span className='text-caption text-muted-foreground text-center'>
										{day.label.split(' ')[1]}
									</span>
								</li>
							))}
						</ol>
					</div>
					{/* A table ignores the 1px height of sr-only and spills its rows below the page, which adds blank scroll height, so the wrapper does the clipping. */}
					<div className='sr-only'>
						<table>
							<caption>Activity per day</caption>
							<thead>
								<tr>
									<th scope='col'>Day</th>
									{withChanges ? <th scope='col'>Changes</th> : null}
									<th scope='col'>Messages</th>
								</tr>
							</thead>
							<tbody>
								{days.map(day => (
									<tr key={day.date}>
										<th scope='row'>{day.label}</th>
										{withChanges ? <td>{day.changes}</td> : null}
										<td>{day.messages}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</>
			)}
		</DashboardPanel>
	)
}
