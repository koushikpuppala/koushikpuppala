import type { Metadata } from 'next'
import { EducationEditor } from 'components/education/education-editor'

export const metadata: Metadata = {
	title: 'New education',
	description: 'Create a education entry for the portfolio.',
}

const NewEducationPage = () => {
	return <EducationEditor mode='create' />
}

export default NewEducationPage
