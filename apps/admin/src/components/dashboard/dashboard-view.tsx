'use client'

import { useDashboardBlocks } from 'lib/use-dashboard-block'
import { ErrorBanner } from 'components/ui/error-banner'
import { ActivityChart } from 'components/dashboard/activity-chart'
import { CompletenessCard } from 'components/dashboard/completeness-card'
import { DashboardHero } from 'components/dashboard/dashboard-hero'
import { HealthPanel } from 'components/dashboard/health-panel'
import { KpiTiles } from 'components/dashboard/kpi-tiles'
import { MilestonesCard } from 'components/dashboard/milestones-card'
import { RecentInquiries } from 'components/dashboard/recent-inquiries'
import { RecentMutations } from 'components/dashboard/recent-mutations'
import { SiteCard } from 'components/dashboard/site-card'

export const DashboardView = () => {
	const blocks = useDashboardBlocks()
	const all = Object.values(blocks)

	const refreshAll = () => {
		for (const block of all) block.reload()
	}
	const everythingFailed = all.every(block => block.status === 'error' && block.data === null)

	return (
		<div className='space-y-6'>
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

			<ActivityChart block={blocks.activity} />

			<div className='grid gap-6 lg:grid-cols-12'>
				<div className='lg:col-span-5'>
					<SiteCard site={blocks.site} projects={blocks.projects} />
				</div>
				<div className='lg:col-span-4'>
					<CompletenessCard block={blocks.completeness} />
				</div>
				<div className='lg:col-span-3'>
					<MilestonesCard blocks={blocks} />
				</div>
				<div className='lg:col-span-7'>
					<RecentInquiries block={blocks.contacts} />
				</div>
				<div className='lg:col-span-5'>
					<HealthPanel block={blocks.health} />
				</div>
				<div className='lg:col-span-12'>
					<RecentMutations block={blocks.audits} />
				</div>
			</div>
		</div>
	)
}
