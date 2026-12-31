'use client'

import type { MetadataRecord } from 'types/models'
import { useState } from 'react'
import { Switch } from 'components/ui/switch'
import { metadataActions } from 'actions/metadata'
import { useServerList } from 'lib/use-server-list'
import { SettingsSkeleton } from 'components/skeletons'
import { SaveBar } from 'components/cms/save-bar'
import { EditorPanel } from 'components/cms/editor-panel'
import { ConfirmDialog } from 'components/cms/confirm-dialog'
import { MediaPickerModal } from 'components/cms/media-picker-modal'
import { KeywordsCard } from 'components/settings/keywords-card'
import { MetadataTable } from 'components/settings/metadata-table'
import { ErrorBanner } from 'components/ui/error-banner'
import { OpenGraphCard } from 'components/settings/open-graph-card'
import { SettingsHeader } from 'components/settings/settings-header'
import { PathnamePicker } from 'components/settings/pathname-picker'
import { useMetadataForm } from 'components/settings/use-metadata-form'
import { MetadataPreviews } from 'components/settings/metadata-previews'
import { SearchMetadataCard } from 'components/settings/search-metadata-card'

const listMetadata = (query: URLSearchParams, signal: AbortSignal) =>
	metadataActions.list<MetadataRecord>(query, signal)

export const SettingsView = () => {
	const table = useServerList(listMetadata)
	const metadata = useMetadataForm(table.reload)
	const [pickingImage, setPickingImage] = useState(false)
	const { form, setField } = metadata

	if (metadata.loading && !metadata.loadedOnce) return <SettingsSkeleton />

	const loadError = metadata.fetchError ?? table.error

	return (
		<div className='space-y-8'>
			<form onSubmit={metadata.save} noValidate className='space-y-6'>
				<SettingsHeader
					refreshing={metadata.loading || table.loading}
					onRefresh={metadata.reload}
				/>

				{loadError && <ErrorBanner message={loadError} onRetry={metadata.reload} />}
				{metadata.saveError && <ErrorBanner message={metadata.saveError} />}

				<div className='grid grid-cols-1 items-start gap-6 lg:grid-cols-2'>
					<div className='space-y-6'>
						<PathnamePicker
							form={form}
							routes={metadata.routes}
							savedKeys={metadata.savedKeys}
							onSelect={metadata.requestPath}
						/>
						<SearchMetadataCard form={form} setField={setField} />
						<KeywordsCard form={form} setField={setField} />
						<OpenGraphCard
							form={form}
							setField={setField}
							fromLibrary={metadata.ogFromLibrary}
							onPick={() => setPickingImage(true)}
						/>

						<EditorPanel title='Publish'>
							<div className='flex items-center justify-between gap-4'>
								<div>
									<h2 className='text-foreground text-sm font-semibold'>Published</h2>
									<p className='text-muted-foreground mt-0.5 text-xs'>
										An unpublished page has no effect on the public site. Visitors keep seeing the
										site defaults.
									</p>
								</div>
								<Switch
									checked={form.isPublished}
									onChange={checked => setField('isPublished', checked)}
									label='Publish these SEO tags'
								/>
							</div>
						</EditorPanel>
					</div>

					<MetadataPreviews form={form} fallback={metadata.fallback} />
				</div>

				{metadata.dirty && (
					<SaveBar
						updatedAt={metadata.updatedAt}
						saving={metadata.saving}
						onDiscard={metadata.discard}
						onSave={() => metadata.save()}
					/>
				)}

				<MediaPickerModal
					open={pickingImage}
					onOpenChange={setPickingImage}
					onSelect={media => {
						metadata.pickImage(media.url)
						setPickingImage(false)
					}}
					title='Select a social image'
				/>
			</form>

			<MetadataTable
				items={table.items}
				loading={table.loading}
				total={table.total}
				onLoad={metadata.requestPath}
			/>

			<ConfirmDialog
				open={metadata.pendingPath !== null}
				onOpenChange={open => !open && metadata.cancelPath()}
				title='Discard unsaved changes?'
				description='Switching page drops the changes you made to this one.'
				confirmLabel='Discard changes'
				cancelLabel='Keep editing'
				onConfirm={metadata.confirmPath}
			/>

			<ConfirmDialog
				open={metadata.guard.confirmOpen}
				onOpenChange={open => !open && metadata.guard.stay()}
				title='Discard unsaved changes?'
				description='You have changes that are not saved. If you leave now they are lost.'
				confirmLabel='Discard changes'
				cancelLabel='Keep editing'
				onConfirm={metadata.guard.leave}
			/>
		</div>
	)
}
