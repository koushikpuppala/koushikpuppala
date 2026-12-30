import type { Metadata } from 'next'
import { EducationEditor } from 'components/education/education-editor'

export const metadata: Metadata = {
	title: 'Edit education',
	description: 'Update a education entry on the portfolio.',
}

const EditEducationPage = () => {
	return <EducationEditor mode='edit' />
}

export default EditEducationPage
