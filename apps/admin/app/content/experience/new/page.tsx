import type { Metadata } from 'next'
import { ExperienceEditor } from 'components/experience/experience-editor'

export const metadata: Metadata = {
	title: 'New experience',
	description: 'Create a experience entry for the portfolio.',
}

const NewExperiencePage = () => {
	return <ExperienceEditor mode='create' />
}

export default NewExperiencePage
