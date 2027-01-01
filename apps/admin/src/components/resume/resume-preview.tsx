import type { ResumePreviewProps } from 'types/components/admin'
import { File } from 'components/icons'
import { Badge } from 'components/ui/badge'

const fileSize = (bytes: number) =>
	bytes < 1024 * 1024
		? `${Math.max(1, Math.round(bytes / 1024))} KB`
		: `${(bytes / 1024 / 1024).toFixed(1)} MB`

export const ResumePreview = ({ resume }: ResumePreviewProps) => {
	const fileName = resume.media?.fileName ?? resume.media?.url?.split('/').pop()
	const size = resume.fileSize ?? resume.media?.size

	if (!resume.title && !resume.summary && !fileName)
		return (
			<p className='text-muted-foreground text-small'>Start typing to see the download card.</p>
		)

	return (
		<>
			<div className='flex items-start justify-between gap-3'>
				<p className='text-foreground text-title font-semibold'>{resume.title}</p>
				{resume.versionName ? <Badge variant='signal'>{resume.versionName}</Badge> : null}
			</div>
			{resume.summary ? (
				<p className='text-muted-foreground text-small line-clamp-5'>{resume.summary}</p>
			) : null}
			{fileName ? (
				<div className='border-border flex items-center gap-3 rounded-md border px-3 py-2'>
					<File aria-hidden className='text-destructive size-5 shrink-0' />
					<div className='min-w-0'>
						<p className='text-foreground text-small truncate font-medium'>{fileName}</p>
						{size ? <p className='text-muted-foreground text-caption'>{fileSize(size)}</p> : null}
					</div>
				</div>
			) : null}
		</>
	)
}
