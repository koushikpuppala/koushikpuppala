import type { Metadata } from 'next'
import type { ViewPageProps } from 'types/components/admin'
import { notFound } from 'next/navigation'
import { RecordView } from 'components/records/record-view'
import { isRecordKind } from 'lib/record-views'

export const metadata: Metadata = {
	title: 'View record',
	description: 'Read one record exactly as it is saved.',
}

const ViewRecordPage = async ({ params }: ViewPageProps) => {
	const { kind, id } = await params

	if (!isRecordKind(kind)) notFound()

	return <RecordView kind={kind} id={id} />
}

export default ViewRecordPage
