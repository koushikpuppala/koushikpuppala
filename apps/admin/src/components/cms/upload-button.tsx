'use client'

import type { UploadButtonProps } from 'types/components/admin'
import { useRef } from 'react'
import { Button } from 'ui/button'
import { RefreshCw, Upload } from 'components/icons'

export const UploadButton = ({
	accept,
	uploading,
	onChange,
	label,
	size,
	multiple,
}: UploadButtonProps) => {
	const input = useRef<HTMLInputElement>(null)
	const icon = size === 'sm' ? 'size-3.5' : 'size-4'

	return (
		<>
			<input
				ref={input}
				type='file'
				accept={accept}
				multiple={multiple}
				className='hidden'
				tabIndex={-1}
				aria-hidden='true'
				onChange={onChange}
				disabled={uploading}
			/>
			<Button
				type='button'
				variant='signal'
				size={size}
				disabled={uploading}
				onClick={() => input.current?.click()}>
				{uploading ? (
					<>
						<RefreshCw className={`${icon} animate-spin`} />
						<span>Uploading to S3…</span>
					</>
				) : (
					<>
						<Upload className={icon} />
						<span>{label}</span>
					</>
				)}
			</Button>
		</>
	)
}
