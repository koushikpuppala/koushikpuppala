import type { Metadata } from 'next'
import { ProjectEditor } from 'components/projects/project-editor'

export const metadata: Metadata = {
	title: 'Edit project',
	description: 'Update a portfolio case study, its stack, links and media.',
}

const EditProjectPage = () => {
	return <ProjectEditor mode='edit' />
}

export default EditProjectPage
