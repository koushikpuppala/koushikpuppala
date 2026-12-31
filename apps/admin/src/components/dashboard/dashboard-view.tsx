'use client'

import { useDashboardBlocks } from 'lib/use-dashboard-block'
import { ErrorBanner } from 'components/ui/error-banner'
import { ActivityChart } from 'components/dashboard/activity-chart'
import { DashboardHero } from 'components/dashboard/dashboard-hero'
import { FinishList } from 'components/dashboard/finish-list'
import { FreshnessPanel } from 'components/dashboard/freshness-panel'
import { HealthPanel } from 'components/dashboard/health-panel'
import { InboxPanel } from 'components/dashboard/inbox-panel'
import { KpiTiles } from 'components/dashboard/kpi-tiles'
import { RecentMutations } from 'components/dashboard/recent-mutations'

export const DashboardView = () => {
	const blocks = useDashboardBlocks()
	const all = Object.values(blocks)

	const refreshAll = () => {
		for (const block of all) block.reload()
	}
	const everythingFailed = all.every(block => block.status === 'error' && block.data === null)

	return (
		<div className='flex min-h-full flex-col gap-5'>
			<DashboardHero
				blocks={blocks}
				refreshing={all.some(block => block.refreshing)}
				onRefresh={refreshAll}
			/>

			{everythingFailed && (
				<ErrorBanner
					message="Couldn't reach the API. It may be down, or your session may have expired."
					onRetry={refreshAll}
				/>
			)}

			<KpiTiles blocks={blocks} />

			<div className='grid flex-1 gap-5 lg:grid-cols-12'>
				<div className='flex flex-col gap-5 lg:col-span-8'>
					<InboxPanel inbox={blocks.inbox} contacts={blocks.contacts} />
					<FinishList block={blocks.finish} />
					<RecentMutations block={blocks.audits} />
				</div>
				<div className='flex flex-col gap-5 lg:col-span-4'>
					<HealthPanel block={blocks.health} traffic={blocks.traffic} />
					<FreshnessPanel block={blocks.freshness} />
					<ActivityChart block={blocks.activity} />
				</div>
			</div>
		</div>
	)
}
