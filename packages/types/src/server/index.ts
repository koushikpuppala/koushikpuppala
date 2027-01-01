import type { Type } from '@nestjs/common'
import type { DecodedIdToken } from 'firebase-admin/auth'
import type { AclRuleAction, AclRuleType, AuditAction, MediaType, Models } from '@repo/prisma'

export type RequestContextData = {
	userId?: string
	ipAddress?: string
	userAgent?: string
	requestId?: string
}

export type RequestMeta = {
	requestId: string
	endpoint: string
}

// The two failures the Prisma 8 client raises for the database: a rejected query (with the
// PostgreSQL state code) and a connection that could not be made.
export type SqlError = {
	kind: 'sql_query' | 'sql_connection'
	sqlState?: string
	constraint?: string
	table?: string
	column?: string
}

// The shape the Prisma 8 client accepts for a Json column.
export type JsonValue =
	string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue }

export type BooleanPageOptions<Row> = {
	descending: boolean
	skip: number
	take: number
	count: (value: boolean) => Promise<number>
	fetch: (value: boolean, offset: number, size: number) => Promise<Row[]>
}

export type BooleanPage<Row> = { items: Row[]; total: number }

export type CodedError = {
	code?: string
	message?: string
}

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export type ApiEndpointOptions = {
	summary: string
	description?: string
	type?: Type<unknown>
	auth?: boolean
	// Documents the X-Session-Id header; on by default for every route that needs a signed in user.
	sessionHeader?: boolean
	endpoint?: string
	isArray?: boolean
	notFound?: boolean
	badRequest?: boolean
	forbidden?: boolean
	isPaginated?: boolean
	unauthorized?: boolean
	internalServerError?: boolean
	method: HttpMethod
}

export type OrderByList<F extends string> = Array<{ [K in F]?: 'asc' | 'desc' }>

export type CreatedAtFilter = { gte?: Date; lte?: Date }

export type SendEmailOptions = {
	from: string
	to: string
	subject: string
	text: string
	html: string
	replyTo?: string
}

export type EmailContent = Pick<SendEmailOptions, 'subject' | 'text' | 'html'>

export type ContactEmailData = {
	id: string
	name: string
	email: string
	subject: string
	message: string
	source: string | null
	ipAddress: string | null
	createdAt: Date
}

export type RecaptchaVerifyResponse = {
	success: boolean
	score?: number
	action?: string
	hostname?: string
	'error-codes'?: string[]
}

export type UploadFileOptions = {
	buffer: Buffer
	originalName: string
	contentType: string
	folder?: string
}

export type UploadFileResponse = {
	bucket: string
	key: string
	url: string
	size: number
}

export type SignedDownload = { fileName: string; contentType?: string }

export type ResumeNaming = { title: string; versionName: string | null }

export type WithDownloadFileName<T> = T & { downloadFileName: string }

// A users row as the Prisma 8 client returns it, without its relations.
export type UserRow = Omit<Models.public_User, 'assignedContacts' | 'medias' | 'sessions'>

export type MediaRecord = Omit<
	Models.public_Media,
	| 'about'
	| 'education'
	| 'experiences'
	| 'homes'
	| 'projectGalleries'
	| 'projectsHero'
	| 'projectsThumbnail'
	| 'resume'
	| 'services'
	| 'skills'
	| 'uploadedBy'
>

export type ApiMetricInput = Omit<Models.public_ApiMetric, 'id' | 'createdAt'>

export type UserCountFilter =
	| Pick<Models.public_User, 'role'>
	| Pick<Models.public_User, 'status'>
	| Pick<Models.public_User, 'role' | 'status'>

export type UserUpdateData = Partial<
	Pick<Models.public_User, 'displayName' | 'firstName' | 'lastName' | 'role' | 'status'>
>

export type WithGalleryCount = { gallery: number }

export type WithMediaRelation = { media: unknown }

export type ResumeRecord = Omit<Models.public_Resume, 'media'>

export type ResumeWithMedia = WithDownloadFileName<ResumeRecord & { media: MediaRecord }>

export type LatestResume = WithDownloadFileName<
	ResumeRecord & { media: Pick<MediaRecord, 'size' | 'mimeType'> }
> & { hasFile: boolean }

export type StoredObject = { contentType?: string; size?: number }

export type StorageService = {
	upload(options: UploadFileOptions): Promise<UploadFileResponse>
	delete(key: string): Promise<void>
	exists(key: string): Promise<boolean>
	stat(key: string): Promise<StoredObject | null>
	getSignedUrl(key: string, expiresIn?: number, download?: SignedDownload): Promise<string>
	getPresignedUploadUrl(
		Key: string,
		ContentType: string,
		ContentLength: number,
		expiresIn?: number,
	): Promise<string>
}

export type AllowedUpload = { extensions: string[]; type: MediaType }

export type AuditLogEntry = {
	id: string
	action: AuditAction
	entity: string
	entityId: string
	oldData: JsonValue | null
	newData: JsonValue | null
	actor: string
	actorId: string | null
	ipAddress: string | null
	userAgent: string | null
	requestId: string | null
	createdAt: Date
	actorEmail: string | null
}

export type AuditLogParams = {
	action: AuditAction
	entity: string
	entityId: string
	oldData?: unknown
	newData?: unknown
	actorId?: string
	actorName?: string
	ipAddress?: string
	userAgent?: string
	requestId?: string
}

export type AuditLogCreateParams = AuditLogParams & { actor?: string }

export type RevalidateConfig = { url: string; secret?: string }
export type LoggerConfig = { dir: string; level: string }
export type SentryConfig = { enabled: boolean; dsn?: string }
export type RecaptchaConfig = { secretKey: string; minScore: number }
export type MailConfig = { from: string; contactTo: string; adminUrl: string }
export type AwsConfig = { region: string; s3Bucket: string; cdnUrl: string; verifyUploads: boolean }

export type PublishFields = { isPublished: boolean; publishedAt: Date | null }

export type Identifiable = { id: string }

export type Publishable = Identifiable & { isPublished: boolean }

export type DeletedRecord = { id: string; deleted: true }

export type LogFields = Record<string, unknown>

export type TimedOptions<T> = {
	result?: (value: T) => LogFields
	expected?: (error: unknown) => boolean
}

export type NameParts = { firstName: string; lastName: string }

export type MailService = {
	send(options: SendEmailOptions): Promise<void>
}

export type SessionContext = {
	token?: string
	decodedToken?: DecodedIdToken
	ip?: string
	userAgent?: string
}

export type Serializable = {
	toJSON?: () => unknown
}

// What Redis keeps for one session id: whose it is and whether it has been ended.
export type SessionCacheEntry = {
	firebaseUid: string
	revoked: boolean
}

export type UnwrappedBody = {
	result?: unknown
	message: string
	error?: boolean
	count?: number
}

export type DescribedError = {
	status: number
	rawMessage: unknown
	clientMessage: string
}

export type AclDecision = 'allow' | 'block'

export type AclRequest = { ip: string; userAgent: string; path: string }

export type AclRuleInput = Pick<
	Models.public_AclRule,
	'type' | 'value' | 'action' | 'pathPattern' | 'priority'
> & { exceptIps: string[] }

export type AclStoredRule = AclRuleInput & { id: string }

// A stored rule as the Prisma 8 client returns it: its list column is nullable and read only.
export type AclRuleRow = Omit<AclStoredRule, 'exceptIps'> & {
	exceptIps: readonly (string | null)[] | null
	enabled: boolean
	note: string | null
}

export type AclRuleDraft = AclRuleInput & { enabled: boolean }

export type AclRuleChange = {
	id?: string
	next: (AclStoredRule & { enabled: boolean }) | null
}

export type AclCompiledRule = {
	id: string
	type: AclRuleType
	action: AclRuleAction
	priority: number
	appliesTo: (path: string) => boolean
	matches: (request: AclRequest) => boolean
}
