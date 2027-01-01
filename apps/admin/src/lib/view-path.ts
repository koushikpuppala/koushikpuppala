import type { RecordKind } from 'types/components/admin'

export const viewPath = (kind: RecordKind, id: string): string => `/view/${kind}/${id}`
