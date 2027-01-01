import { connection, NextResponse } from 'next/server'
import { getProjectsData } from 'lib/projects-data'
import { getExperienceData } from 'lib/experience-data'
import { getServicesData } from 'lib/skills-data'
import { getEducationData } from 'lib/education-data'
import { buildSearchIndex } from 'lib/search-index'

// Built from the same cached loaders the pages use, so the palette searches what visitors can read.
export const GET = async () => {
	await connection()

	const [projects, experiences, services, education] = await Promise.all([
		getProjectsData(),
		getExperienceData(),
		getServicesData(),
		getEducationData(),
	])

	return NextResponse.json(buildSearchIndex({ projects, experiences, services, education }), {
		headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
	})
}
