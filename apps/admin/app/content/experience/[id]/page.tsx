import type { Metadata } from 'next'
import { ExperienceEditor } from 'components/experience/experience-editor'

export const metadata: Metadata = {
	title: 'Edit experience',
	description: 'Update a experience entry on the portfolio.',
}

const EditExperiencePage = () => {
	return <ExperienceEditor mode='edit' />
}

export default EditExperiencePage
