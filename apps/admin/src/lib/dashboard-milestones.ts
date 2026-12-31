import type { Milestone, MilestoneInput } from 'types/components/admin'
import { daysBetween } from 'lib/activity-days'

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many)

// Only milestones the real counts have earned appear, so the card never claims something that did not happen.
export const buildMilestones = ({
	published,
	messages,
	changes,
	since,
	now,
}: MilestoneInput): Milestone[] => {
	const earned: Milestone[] = []

	if (published > 0)
		earned.push({
			id: 'projects',
			label: `${published} ${plural(published, 'project', 'projects')} live`,
			detail: 'Published on your portfolio',
		})

	if (messages > 0)
		earned.push({
			id: 'messages',
			label: messages === 1 ? 'First message received' : `${messages} messages received`,
			detail: 'Someone reached out',
		})

	if (changes >= 100)
		earned.push({
			id: 'changes',
			label: `${changes} edits`,
			detail: 'Changes logged in the studio',
		})

	if (since) {
		const days = daysBetween(new Date(since), now)

		if (days >= 30)
			earned.push({
				id: 'age',
				label:
					days >= 365
						? `${Math.floor(days / 365)} ${plural(Math.floor(days / 365), 'year', 'years')} of edits`
						: `${days} days of edits`,
				detail: 'Since the first change',
			})
	}

	return earned
}
