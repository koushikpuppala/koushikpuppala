import type { Project, ProjectGalleryInput, PublishedProjectGalleryItem } from 'types/models'

import { DTO_FIELDS } from 'types/api'
import { pickFields } from 'lib/utils'
import { adminFetch } from 'lib/api-client'
import { createCollectionActions } from 'actions/collection'

const collection = createCollectionActions<Project>('/api/v1/projects', DTO_FIELDS.project)

// A gallery entry is identified by its project and its media file.
const galleryPath = (projectId: string, mediaId?: string) =>
	`/api/v1/projects/${projectId}/gallery${mediaId ? `/${mediaId}` : ''}`

export const projectsActions = {
	...collection,

	addGalleryMedia: (projectId: string, data: ProjectGalleryInput) =>
		adminFetch<PublishedProjectGalleryItem>(galleryPath(projectId), {
			method: 'POST',
			body: JSON.stringify(pickFields(data, DTO_FIELDS.projectGallery)),
		}),

	updateGalleryMedia: (
		projectId: string,
		mediaId: string,
		data: Partial<PublishedProjectGalleryItem>,
	) =>
		adminFetch<PublishedProjectGalleryItem>(galleryPath(projectId, mediaId), {
			method: 'PATCH',
			body: JSON.stringify(pickFields(data, DTO_FIELDS.projectGallery)),
		}),

	removeGalleryMedia: (projectId: string, mediaId: string) =>
		adminFetch(galleryPath(projectId, mediaId), { method: 'DELETE' }),
}
