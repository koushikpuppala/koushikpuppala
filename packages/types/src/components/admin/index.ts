import type {
	ChangeEvent,
	ComponentType,
	Dispatch,
	HTMLAttributes,
	ReactNode,
	SetStateAction,
	SubmitEvent,
} from 'react'
import type {
	AuditLogItem,
	ContactMessage,
	FetchResult,
	HealthStatusData,
	ListResult,
} from '../../api/index'
import type { DataTableDefaultSort } from '../ui/index'
import type { AuthNotice, AuthStage, SessionUser } from '../../auth/index'
import type { ContactStatus, UserRole, UserStatus } from '../../enums/index'
import type { UserRecord } from '../../api/users'
import type {
	AboutContent,
	AboutStat,
	AclRule,
	Education,
	MetadataRecord,
	Experience,
	HomeContent,
	MediaAsset,
	PickedMedia,
	Project,
	PublishedProjectGalleryItem,
	ResumeRecord,
	Service,
	Social,
} from '../../models/index'
import type { ClassNameProps } from '../ui/index'

export type PublishState = 'PUBLISHED' | 'DRAFT'

export type WithPublishState<T> = T & { status?: PublishState }

export type ExperienceRow = WithPublishState<Experience>
export type EducationRow = WithPublishState<Education>
export type ServiceRow = WithPublishState<Service>
export type SocialRow = WithPublishState<Social>
export type AclRuleRow = WithPublishState<AclRule>

export type ProjectRow = Omit<Project, 'status'> & {
	status?: PublishState
	lifecycle?: Project['status']
}

export type FilterMap = Record<string, string | ((value: string) => [param: string, value: string])>

export type ListQueryOptions = {
	sort?: Record<string, string>
	filters?: FilterMap
}

export type ReadableParams = Pick<URLSearchParams, 'get'>

export type ItemOf<R> = R extends ListResult<infer T> ? T : never

export type ListFetcher<R> = (
	query: URLSearchParams,
	signal: AbortSignal,
) => Promise<FetchResult<R>>

export type MediaLibraryOptions = {
	enabled?: boolean
	type?: string
}

export type Identified = { id: string }

export type Theme = 'dark' | 'light'

export type ThemeContextValue = {
	theme: Theme
	toggleTheme: () => void
	setTheme: (t: Theme) => void
	glass: boolean
	toggleGlass: () => void
	setGlass: (on: boolean) => void
}

export type IconComponent = ComponentType<ClassNameProps>

export type NavItem = {
	href: string
	label: string
	icon: IconComponent
}

export type NavSection = {
	group: string | null
	items: NavItem[]
}

export type SearchRecord = Record<string, unknown>

export type RecordKind =
	'projects' | 'experience' | 'education' | 'services' | 'social' | 'users' | 'access-rules'

export type RecordFieldType =
	'text' | 'longtext' | 'date' | 'datetime' | 'bool' | 'badge' | 'list' | 'tags' | 'link' | 'image'

export type RecordField = {
	label: string
	key: string
	type: RecordFieldType
	wide?: boolean
}

export type RecordViewConfig = {
	subject: string
	listHref: string
	listLabel: string
	editHref: (id: string) => string
	get: (id: string) => Promise<FetchResult<SearchRecord>>
	remove: (id: string) => Promise<FetchResult<unknown>>
	title: (record: SearchRecord) => string
	subtitle: (record: SearchRecord) => string
	fields: RecordField[]
}

export type ViewPageProps = { params: Promise<{ kind: string; id: string }> }

export type RecordViewProps = { kind: RecordKind; id: string }

export type RecordFieldValueProps = { field: RecordField; record: SearchRecord }

export type SearchSource = {
	id: string
	label: string
	icon: IconComponent
	listHref: string
	editHref?: (id: string) => string
	viewHref?: (id: string) => string
	list: (
		query: URLSearchParams,
		signal?: AbortSignal,
	) => Promise<FetchResult<ListResult<SearchRecord>>>
	remove: (id: string) => Promise<FetchResult<unknown>>
	describe: (item: SearchRecord) => { title: string; subtitle: string }
}

export type SearchResult = {
	key: string
	id: string
	title: string
	subtitle: string
	source: SearchSource
}

export type CommandItem = {
	id: string
	label: string
	category: string
	icon: IconComponent
	action: () => void
	shortcut?: string
	result?: SearchResult
}

export type DeepLinkOptions = {
	enabled?: boolean
	onNew: () => void
	onEdit: (id: string) => void | Promise<void>
}

export type CommandPaletteProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
}

export type BootStep = { title: string; step: number; progress: number }

export type StudioBootProps = { stage: AuthStage }

export type AuthNoticeBannerProps = {
	notice: AuthNotice
	// Shown under an ended notice only when the person was on a page other than the dashboard.
	returnLine: boolean
	onRetry: () => void
	retryDisabled: boolean
}

export type FieldMessageProps = { id: string; children: ReactNode }

export type BadgeVariant =
	'default' | 'secondary' | 'outline' | 'success' | 'warning' | 'destructive' | 'signal'

export type BadgeProps = HTMLAttributes<HTMLDivElement> & { variant?: BadgeVariant }

export type DialogProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	side?: boolean
	children: ReactNode
}

export type DialogIdsValue = { titleId: string; descriptionId: string }

export type DialogContentProps = {
	className?: string
	children: ReactNode
	onClose?: () => void
	role?: 'dialog' | 'alertdialog'
	'aria-label'?: string
}

export type FormErrorProps = { message: string | null }

export type CollectionColumn<T> = {
	key: string
	header: string
	render?: (item: T) => ReactNode
	className?: string
	sortable?: boolean
	phone?: CollectionPhoneRole
}

export type CollectionPhoneRole = 'primary' | 'status' | 'secondary' | 'hidden'

export type CollectionItem = { id: string; status?: string }

export type StatusLabels = { on: string; off: string; turnOn: string; turnOff: string }

export type CollectionManagerProps<T extends CollectionItem> = {
	title: string
	description?: string
	items: T[]
	totalCount: number
	columns: CollectionColumn<T>[]
	loading?: boolean
	error?: string | null
	onRetry?: () => void
	onCreate?: () => void
	onEdit?: (item: T) => void
	onDelete?: (item: T) => void | Promise<void>
	onTogglePublish?: (item: T) => void | Promise<void>
	viewHref?: (item: T) => string
	createLabel?: string
	actionsExtra?: (item: T) => ReactNode
	statusLabels?: StatusLabels
	defaultSort?: DataTableDefaultSort
}

export type RowMenuProps = {
	label: string
	onEdit?: () => void
	onDelete?: () => void
	deleteReason?: string | null
}

export type RowMenuPosition = { top: number; right: number }

export type ConfirmDialogProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	title: string
	description: string
	confirmLabel?: string
	cancelLabel?: string
	variant?: 'destructive' | 'default' | 'signal'
	loading?: boolean
	onConfirm: () => void | Promise<void>
}

export type MediaPickerModalProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	onSelect: (media: PickedMedia) => void
	title?: string
}

export type SingletonEditorProps = {
	title: string
	description?: string
	isDirty?: boolean
	loading?: boolean
	skeleton?: ReactNode
	saving?: boolean
	error?: string | null
	onRetry?: () => void
	onSave: () => void | Promise<void>
	onDiscard?: () => void
	updatedAt?: Date | string | null
	notice?: string | null
	isPublished?: boolean
	onTogglePublish?: () => void | Promise<void>
	publishing?: boolean
	canPublish?: boolean
	// A fact shown in the publishing card, such as the download count of a resume.
	meta?: string
	// Extra cards for the right rail, above the preview (the image picker).
	rail?: ReactNode
	preview?: ReactNode
	children: ReactNode
}

export type PublishingCardProps = {
	isPublished: boolean
	updatedAt?: Date | string | null
	meta?: string
	showStatus: boolean
}

export type PreviewCardProps = { children: ReactNode }

export type HomePreviewProps = { content: HomeContent }

export type AboutPreviewProps = { content: AboutContent }

export type ResumePreviewProps = { resume: ResumeRecord }

export type PublishButtonProps = {
	isPublished: boolean
	publishing: boolean
	isDirty: boolean
	disabled: boolean
	onClick: () => void | Promise<void>
}

export type EditorErrorProps = { error: string; onRetry?: () => void }

export type FormDialogBaseProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
}

export type EducationFormDialogProps = FormDialogBaseProps & {
	education: Partial<EducationRow> | null
	onSave: (edu: Partial<EducationRow>) => Promise<void>
}

export type ExperienceFormDialogProps = FormDialogBaseProps & {
	experience: Partial<ExperienceRow> | null
	onSave: (exp: Partial<ExperienceRow>) => Promise<void>
}

export type ProjectEditorProps = { mode: EditorMode }

export type RecordRouteParams = { id: string }

export type LeaveInterceptor = (action: () => void) => void

export type LeaveGuardState = {
	confirmOpen: boolean
	stay: () => void
	leave: () => void
	goBack: (fallbackHref: string) => void
	finish: (href: string) => void
}

export type ToastKind = 'success' | 'error'

export type ToastItem = { id: number; kind: ToastKind; message: string }

export type ToastContextValue = { notify: (kind: ToastKind, message: string) => void }

export type EditorPageProps = {
	title: string
	description: string
	backHref: string
	backLabel: string
	dirty: boolean
	canSave: boolean
	saving: boolean
	error?: string | null
	submitLabel: string
	guard: LeaveGuardState
	onSubmit: (event: SubmitEvent<HTMLFormElement>) => void | Promise<void>
	children: ReactNode
}

export type EditorNotFoundProps = { backHref: string; backLabel: string; subject: string }

export type EditorFieldErrors = Partial<Record<string, string>>

export type RecordEditorOptions<Form extends object, Payload extends object, Rec extends object> = {
	mode: EditorMode
	subject: string
	listHref: string
	fieldPrefix: string
	empty: Form
	toForm: (record: Rec) => Form
	toPayload: (form: Form) => Payload
	validate: (form: Form) => EditorFieldErrors
	nameOf: (payload: Payload) => string
	errorField?: (message: string) => string | null
	get: (id: string) => Promise<FetchResult<Rec>>
	save: (id: string | undefined, body: Partial<Payload>) => Promise<FetchResult<unknown>>
}

export type RecordEditorState<Form extends object> = {
	id: string | undefined
	form: Form
	setForm: Dispatch<SetStateAction<Form>>
	setField: <K extends keyof Form>(key: K, value: Form[K]) => void
	loading: boolean
	loadError: string | null
	missing: boolean
	reload: () => Promise<void>
	saving: boolean
	saveError: string | null
	fieldErrors: EditorFieldErrors
	dirty: boolean
	guard: LeaveGuardState
	submit: (event: SubmitEvent<HTMLFormElement>) => Promise<void>
}

export type EditorMode = 'create' | 'edit'

export type RecordEditorProps = { mode: EditorMode }

export type ServiceFormDialogProps = FormDialogBaseProps & {
	service: Partial<ServiceRow> | null
	onSave: (svc: Partial<ServiceRow>) => Promise<void>
}

export type SocialFormDialogProps = FormDialogBaseProps & {
	social: Partial<SocialRow> | null
	onSave: (soc: Partial<SocialRow>) => Promise<void>
}

export type AclRuleFormDialogProps = FormDialogBaseProps & {
	rule: Partial<AclRuleRow> | null
	onSave: (rule: Partial<AclRuleRow>) => Promise<void>
}

export type UserCreateDialogProps = FormDialogBaseProps & {
	onCreated: (user: UserRecord) => void
}

export type TelemetryProblem = { id: string; title: string; detail: string }

export type UserGuard = { self: boolean; lastAdmin: boolean; reason: string | null }

export type UserEditDialogProps = {
	user: UserRecord | null
	guard: UserGuard
	onClose: () => void
	onUpdated: (id: string, role: UserRole, status: UserStatus) => void
}

export type FieldRow = { key: string; label: string; before?: unknown; after?: unknown }

export type DisplayValue =
	| { kind: 'empty' }
	| { kind: 'text'; text: string; mono?: boolean }
	| { kind: 'json'; text: string }

export type AuditSide = 'before' | 'after'

export type ActionStyle = { variant: BadgeVariant; verb: string }

export type ActionBadgeProps = { action: string; className?: string }

export type ValueProps = { value: unknown }

export type SideProps = { tone: AuditSide; value: unknown }

export type ChangeListProps = { rows: FieldRow[] }

export type FieldListProps = { rows: FieldRow[]; side: AuditSide }

export type SectionProps = { title: string; meta?: string; children: ReactNode }

export type DetailProps = { label: string; children: ReactNode }

export type RecordBodyProps = { log: AuditLogItem }

export type AuditLogDialogProps = {
	log: AuditLogItem | null
	onClose: () => void
}

export type RecentContact = Pick<
	ContactMessage,
	'id' | 'name' | 'email' | 'subject' | 'createdAt' | 'status'
>

export type RecentAudit = Pick<AuditLogItem, 'id' | 'actor' | 'action' | 'entity' | 'createdAt'>

export type HealthRowProps = {
	icon: ReactNode
	label: string
	state: boolean | null
	detail?: string
	last?: boolean
}

export type SingletonLayout = 'home' | 'about' | 'resume'

export type FieldRowLayout = number | 'tall'

export type SingletonFieldLayout = ReadonlyArray<FieldRowLayout | ReadonlyArray<FieldRowLayout>>

export type PageHeaderSkeletonProps = { actions?: number }

export type StatCardsSkeletonProps = { count?: number; className?: string }

export type TableSkeletonProps = { rows?: number; columns?: number; filters?: number }

export type FieldSkeletonProps = { tall?: boolean }

export type FormFieldsSkeletonProps = {
	rows: FieldRowLayout[]
}

export type LabelledProps = { label: string; children: ReactNode }

export type SingletonFormSkeletonProps = { layout: SingletonLayout }

export type SingletonSkeletonProps = { layout: SingletonLayout; label: string }

export type ListSkeletonProps = { label: string; columns?: number }

export type FormDialogOptions<T, P extends object = Partial<T>> = {
	open: boolean
	record: Partial<T> | null
	empty: Partial<T>
	normalize?: (record: Partial<T>) => Partial<T>
	toPayload: (form: Partial<T>) => P
	onSave: (payload: P) => Promise<void>
	onOpenChange: (open: boolean) => void
	fieldPrefix?: string
	validate?: (form: Partial<T>) => EditorFieldErrors
}

export type FormDialogState<T> = {
	form: Partial<T>
	setForm: Dispatch<SetStateAction<Partial<T>>>
	setField: <K extends keyof T>(key: K, value: T[K]) => void
	saving: boolean
	saveError: string | null
	fieldErrors: EditorFieldErrors
	dirty: boolean
	submit: (event?: SubmitEvent<HTMLFormElement>) => Promise<void>
}

export type FormDialogProps = {
	open: boolean
	onOpenChange: (open: boolean) => void
	title: string
	description: string
	error: string | null
	saving: boolean
	dirty?: boolean
	submitLabel: string
	onSubmit: (event: SubmitEvent<HTMLFormElement>) => void
	className?: string
	aside?: ReactNode
	children: ReactNode
}

export type FieldProps = {
	id?: string
	label: string
	required?: boolean
	error?: string
	className?: string
	children: ReactNode
}

export type StringListFieldProps = {
	label: string
	items: string[] | null | undefined
	onChange: (items: string[]) => void
	placeholder: string
	variant?: 'rows' | 'chips'
	chipVariant?: BadgeVariant
}

export type CheckboxFieldProps = {
	label: string
	checked: boolean | null | undefined
	onChange: (checked: boolean) => void
	className?: string
}

export type PublishStateSelectProps = {
	id: string
	value: PublishState | undefined
	onChange: (value: PublishState) => void
	className?: string
}

export type MediaFieldProps = {
	label: string
	url: string | null | undefined
	alt: string
	buttonLabel: string
	onPick: () => void
	hint?: string
	variant?: 'compact' | 'large'
}

export type SingletonRecord = {
	id?: string
	isPublished?: boolean | null
	updatedAt?: Date | string | null
}

export type SingletonActions<R> = {
	get: () => Promise<FetchResult<R>>
	save: (id: string | undefined, payload: object) => Promise<FetchResult<R>>
	togglePublish: (id: string) => Promise<FetchResult<R>>
}

export type SingletonEditorOptions<T extends SingletonRecord, R> = {
	actions: SingletonActions<R>
	empty: T
	fromRecord: (record: R) => T
	toPayload: (content: T) => object
	merge?: (content: T, saved: R) => T
	validate?: (content: T) => string | null
	label: string
	loadError: string
	saveError: string
}

export type SingletonEditorState<T> = {
	content: T
	change: <K extends keyof T>(key: K, value: T[K]) => void
	update: (updater: (content: T) => T) => void
	loading: boolean
	saving: boolean
	publishing: boolean
	error: string | null
	setError: (error: string | null) => void
	isDirty: boolean
	updatedAt: Date | string | null
	notice: string | null
	setNotice: (notice: string | null) => void
	reload: () => Promise<void>
	discard: () => void
	save: () => Promise<void>
	togglePublish: () => Promise<void>
}

export type NoticeProps = { message: string | null }

export type EditorPanelProps = {
	title?: string
	description?: string
	className?: string
	children: ReactNode
}

export type SaveBarProps = {
	updatedAt?: Date | string | null
	saving: boolean
	disabled?: boolean
	onDiscard: () => void
	onSave: () => void | Promise<void>
}

export type AboutStatsFieldProps = {
	stats: AboutStat[]
	onChange: (stats: AboutStat[]) => void
}

export type ResumeFileCardProps = {
	fileUrl: string
	downloadFileName?: string
	downloads: number
	uploading: boolean
	onUpload: (event: ChangeEvent<HTMLInputElement>) => void
}

export type CollectionViewOptions<R extends ListResult<unknown>, Row extends CollectionItem, P> = {
	list: ListFetcher<R>
	listOptions: ListQueryOptions
	toRow: (item: ItemOf<R>) => Row
	save: (id: string | undefined, data: P) => Promise<FetchResult<unknown>>
	remove: (id: string) => Promise<FetchResult<unknown>>
	togglePublish: (row: Row) => Promise<FetchResult<unknown>>
	fetchOne?: (id: string) => Promise<FetchResult<ItemOf<R>>>
}

export type CollectionViewState<Row extends CollectionItem, P> = {
	manager: Pick<
		CollectionManagerProps<Row>,
		| 'items'
		| 'totalCount'
		| 'loading'
		| 'error'
		| 'onRetry'
		| 'onCreate'
		| 'onEdit'
		| 'onDelete'
		| 'onTogglePublish'
	>
	dialog: {
		open: boolean
		onOpenChange: (open: boolean) => void
		record: Row | null
		onSave: (data: P) => Promise<void>
	}
}

export type DashboardBlockState<T> = {
	status: 'loading' | 'ready' | 'error'
	data: T | null
	error: string | null
	refreshing: boolean
}

export type DashboardBlock<T> = DashboardBlockState<T> & { reload: () => void }

export type ProjectTotals = { total: number; published: number }

export type ContactSummary = { total: number; unread: number; recent: RecentContact[] }

export type ChangeRow = {
	id: string
	action: string
	title: string
	detail: string
	createdAt: string
}

export type AuditSummary = { total: number; recent: RecentAudit[] }

export type HealthSnapshot = { health: HealthStatusData; checkedAt: Date }

// `changes` is null when the audit log is closed to the signed in role (editors).
export type ActivityDay = {
	date: string
	label: string
	changes: number | null
	messages: number
}

export type InboxMessage = Pick<
	ContactMessage,
	'id' | 'name' | 'email' | 'subject' | 'createdAt' | 'status' | 'priority'
>

export type FinishItem = {
	id: string
	label: string
	detail: string
	href: string
	tone: 'draft' | 'empty'
}

export type FinishState = { items: FinishItem[]; more: number }

export type TitledRecord = { id: string } & Record<string, unknown>

export type FreshnessProject = { id: string; title: string; updatedAt?: string }

export type UpdatedAtSource = { updatedAt?: Date | string } | null | undefined

export type FreshnessItem = { id: string; label: string; href: string; updatedAt: string | null }

// `total` and `errorRate` and `avgMs` cover everything the API has recorded, `last24h` only the last day.
export type TrafficSnapshot = { last24h: number; total: number; errorRate: number; avgMs: number }

export type DashboardBlocks = {
	projects: DashboardBlock<ProjectTotals>
	contacts: DashboardBlock<ContactSummary>
	inbox: DashboardBlock<InboxMessage[]>
	media: DashboardBlock<number>
	drafts: DashboardBlock<number>
	audits: DashboardBlock<AuditSummary>
	health: DashboardBlock<HealthSnapshot>
	traffic: DashboardBlock<TrafficSnapshot>
	activity: DashboardBlock<ActivityDay[]>
	finish: DashboardBlock<FinishState>
	freshness: DashboardBlock<FreshnessItem[]>
}

export type AttentionItem = {
	id: string
	label: string
	count?: number
	href: string
	tone: 'signal' | 'destructive'
}

export type AttentionSource = 'contacts' | 'drafts'

export type AttentionState = {
	items: AttentionItem[]
	loading: number
	unavailable: AttentionSource[]
	clear: boolean
}

export type DashboardHeroProps = {
	blocks: DashboardBlocks
	refreshing: boolean
	onRefresh: () => void
}

export type GreetingParts = { greeting: string; name: string }

export type KpiTileProps = {
	label: string
	status: DashboardBlockState<unknown>['status']
	value: number | null
	detail?: string
	emphasis?: boolean
	href: string
	linkLabel: string
	trend?: number[]
	share?: number
}

export type SparklineProps = { values: number[]; label: string }

export type ActivityChartProps = { block: DashboardBlock<ActivityDay[]> }

export type DashboardPanelProps = {
	// The last card of a column stretches to the column's height so no gap is left under it.
	fill?: boolean
	title: string
	icon: ReactNode
	action?: ReactNode
	footer?: ReactNode
	status: DashboardBlockState<unknown>['status']
	refreshing: boolean
	errorLabel: string
	onRetry: () => void
	skeleton: ReactNode
	children: ReactNode
}

export type AttentionStripProps = { state: AttentionState }

export type InboxPanelProps = {
	inbox: DashboardBlock<InboxMessage[]>
	contacts: DashboardBlock<ContactSummary>
}

export type FinishListProps = { block: DashboardBlock<FinishState> }

export type FreshnessPanelProps = { block: DashboardBlock<FreshnessItem[]> }

export type RecentMutationsProps = { block: DashboardBlock<AuditSummary> }

export type TrafficStatProps = { label: string; value: string; alert?: boolean }

export type HealthPanelProps = {
	block: DashboardBlock<HealthSnapshot>
	traffic: DashboardBlock<TrafficSnapshot>
}

export type HealthRowsProps = {
	api: boolean | null
	database: boolean | null
	redis: boolean | null
	apiDetail?: string
}

export type KpiTilesProps = { blocks: DashboardBlocks }

export type MetadataForm = {
	id: string | null
	key: string
	title: string
	description: string
	canonicalUrl: string
	ogImage: string
	robots: string
	keywords: string[]
	isPublished: boolean
}

export type PathPreset = { key: string; label: string }

export type SeoFallback = { title: string; description: string }

export type MetadataFormState = {
	form: MetadataForm
	setField: <K extends keyof MetadataForm>(key: K, value: MetadataForm[K]) => void
	routes: PathPreset[]
	savedKeys: string[]
	requestPath: (key: string) => void
	pendingPath: string | null
	confirmPath: () => void
	cancelPath: () => void
	dirty: boolean
	updatedAt: string | null
	fallback: SeoFallback
	ogFromLibrary: boolean
	pickImage: (url: string) => void
	loading: boolean
	loadedOnce: boolean
	fetchError: string | null
	saving: boolean
	saveError: string
	save: (event?: SubmitEvent<HTMLFormElement>) => Promise<void>
	discard: () => void
	reload: () => void
	guard: LeaveGuardState
}

export type MetadataFieldsProps = {
	form: MetadataForm
	setField: MetadataFormState['setField']
}

export type PathnamePickerProps = {
	form: MetadataForm
	routes: PathPreset[]
	savedKeys: string[]
	onSelect: (key: string) => void
}

export type OpenGraphCardProps = MetadataFieldsProps & {
	onPick: () => void
	fromLibrary: boolean
}

export type MetadataPreviewsProps = { form: MetadataForm; fallback: SeoFallback }

export type SettingsHeaderProps = {
	refreshing: boolean
	onRefresh: () => void
}

export type MetadataTableProps = {
	items: MetadataRecord[]
	loading: boolean
	total: number
	onLoad: (key: string) => void
}

export type SwitchProps = {
	checked: boolean
	onChange: (checked: boolean) => void
	label: string
	disabled?: boolean
}

export type PageHeaderProps = {
	title: string
	description: string
	children?: ReactNode
}

export type RefreshButtonProps = { loading: boolean; onClick: () => void; disabled?: boolean }

export type ErrorBannerProps = { message: string; onRetry?: () => void }

export type CountCardProps = {
	label: string
	value: ReactNode
	loaded: boolean
	valueClassName?: string
	indicator?: boolean
}

export type MessageAction = { label: string; next: ContactStatus }

export type MessageDialogProps = {
	message: ContactMessage | null
	onClose: () => void
	onSaved: () => void
	onDelete: (message: ContactMessage) => void
}

export type ValueBadgeProps = { value: string }

export type BadgeStyle = { variant: BadgeVariant; label: string }

export type UploadButtonProps = {
	accept: string
	uploading: boolean
	onChange: (event: ChangeEvent<HTMLInputElement>) => void
	label: string
	size?: 'sm' | 'default'
	multiple?: boolean
}

export type ServiceTileTone = 'ok' | 'warn' | 'down' | 'info'

export type ServiceTileProps = {
	icon: ReactNode
	label: string
	value: string
	detail: string
	tone: ServiceTileTone
	valueClassName?: string
}

export type AutoRefreshToggleProps = { active: boolean; onToggle: () => void }

export type NavLinksProps = {
	pathname: string
	variant: 'sidebar' | 'drawer'
	onNavigate?: () => void
}

export type MobileNavProps = {
	pathname: string
	onClose: () => void
	onSignOut: () => void
}

export type TopBarProps = {
	pathname: string
	menuOpen: boolean
	onOpenMenu: () => void
	onOpenPalette: () => void
}

export type UserMenuProps = { user: SessionUser | null }

export type SidebarProps = { pathname: string; onSignOut: () => void }

export type DesignSwatch = { name: string; swatchClassName: string; note?: string }

export type DesignTextStep = {
	name: string
	size: string
	className: string
}

export type DesignRadiusStep = { name: string; className: string }

export type DesignControlStep = { name: string; height: string; className: string }

export type DesignSectionProps = { title: string; description: string; children: ReactNode }

export type DesignRow = { id: string; name: string; status: string; count: number }

export type MediaDetailPanelProps = {
	media: MediaAsset | null
	onClose: () => void
	onSaved: (media: MediaAsset) => void
	onDelete: (media: MediaAsset) => void
}

export type ProjectGalleryManagerProps = {
	projectId: string
	cover?: string | null
	items: PublishedProjectGalleryItem[]
}

export type GalleryThumbProps = { url?: string | null; alt: string }
