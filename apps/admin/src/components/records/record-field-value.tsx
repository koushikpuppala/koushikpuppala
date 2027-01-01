import type { RecordFieldValueProps } from 'types/components/admin'
import Image from 'next/image'
import Link from 'next/link'
import { Badge } from 'components/ui/badge'
import { hideBrokenImage } from 'lib/hide-broken-image'
import { valueAt } from 'lib/record-value'
import { formatDate, formatDateTime } from 'utils/formatDate'

const strings = (value: unknown): string[] =>
	Array.isArray(value) ? value.map(item => String(item)) : []

export const RecordFieldValue = ({ field, record }: RecordFieldValueProps) => {
	const value = valueAt(record, field.key)
	const label = String(value ?? '')

	switch (field.type) {
		case 'bool':
			return <Badge variant={value ? 'success' : 'outline'}>{value ? 'Yes' : 'No'}</Badge>
		case 'badge':
			return <Badge variant='outline'>{label}</Badge>
		case 'date':
			return <span>{formatDate(label)}</span>
		case 'datetime':
			return <span>{formatDateTime(label)}</span>
		case 'longtext':
			return <p className='leading-relaxed whitespace-pre-wrap'>{label}</p>
		case 'list':
			return (
				<ul className='list-disc space-y-1.5 pl-5'>
					{strings(value).map(item => (
						<li key={item}>{item}</li>
					))}
				</ul>
			)
		case 'tags':
			return (
				<ul className='flex flex-wrap gap-2'>
					{strings(value).map(item => (
						<li key={item}>
							<Badge variant='outline'>{item}</Badge>
						</li>
					))}
				</ul>
			)
		case 'link':
			return (
				<Link
					href={label}
					target='_blank'
					rel='noopener noreferrer'
					className='text-signal-ink break-all underline-offset-4 hover:underline'>
					{label}
				</Link>
			)
		case 'image':
			return (
				<div className='border-border bg-surface-strong relative h-28 w-48 overflow-hidden rounded-md border'>
					<Image
						src={label}
						alt=''
						fill
						sizes='192px'
						className='object-cover'
						onError={hideBrokenImage}
					/>
				</div>
			)
		default:
			return <span className='break-words'>{label}</span>
	}
}
