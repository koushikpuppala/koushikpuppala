import type { ChangeRow, RecentAudit } from 'types/components/admin'

const VERBS: Record<string, string> = {
	CREATE: 'Created',
	UPDATE: 'Updated',
	DELETE: 'Deleted',
	PUBLISH: 'Published',
	UNPUBLISH: 'Unpublished',
	UPLOAD: 'Uploaded',
}

const isSession = (action: string) => action === 'LOGIN' || action === 'LOGOUT'

const sessionTitle = (actor: string, actions: string[]) => {
	const count = actions.length
	if (actions.every(action => action === 'LOGIN')) {
		return count === 1 ? `${actor} signed in` : `${actor} signed in ${count} times`
	}
	if (actions.every(action => action === 'LOGOUT')) {
		return count === 1 ? `${actor} signed out` : `${actor} signed out ${count} times`
	}
	return `${actor} signed in or out ${count} times`
}

// Runs of sign ins by one person become a single line, so routine access never buries real edits.
export const groupChanges = (audits: RecentAudit[], max: number): ChangeRow[] => {
	const rows: ChangeRow[] = []
	let run: RecentAudit[] = []

	const flush = () => {
		if (run.length === 0) return
		const [latest] = run
		if (latest)
			rows.push({
				id: latest.id,
				action: latest.action,
				title: sessionTitle(
					latest.actor,
					run.map(audit => audit.action),
				),
				detail: 'Session activity',
				createdAt: latest.createdAt,
			})
		run = []
	}

	for (const audit of audits) {
		if (isSession(audit.action)) {
			if (run.length > 0 && run[0]?.actor !== audit.actor) flush()
			run.push(audit)
			continue
		}
		flush()
		rows.push({
			id: audit.id,
			action: audit.action,
			title: `${VERBS[audit.action] ?? audit.action} ${audit.entity.toLowerCase()}`,
			detail: `by ${audit.actor}`,
			createdAt: audit.createdAt,
		})
	}
	flush()

	return rows.slice(0, max)
}
