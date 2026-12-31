import type { Metadata } from 'next'
import { ProjectEditor } from 'components/projects/project-editor'

export const metadata: Metadata = {
	title: 'New project',
	description: 'Create a portfolio case study with its stack, links and media.',
}

const NewProjectPage = () => {
	return <ProjectEditor mode='create' />
}

export default NewProjectPage
