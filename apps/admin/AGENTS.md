# Admin Application

## Overview

Private administrative CMS application. It manages portfolio content, projects, media, experience, education, services, social links, contact messages, and audit logs.

## Key files

| File                                                 | Owns                                                                                                              |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| apps/admin/app/                                      | Routes only: each page renders one view from `src/components/<feature>`                                           |
| apps/admin/src/actions/                              | API calls, one file per feature (`collection.ts` and `singleton.ts` hold the shared calls)                        |
| apps/admin/src/components/shell/admin-shell.tsx      | Fixed sidebar, navigation, and top bar header                                                                     |
| apps/admin/src/components/cms/collection-manager.tsx | Standardized collection views; the table's search, filters, sort and paging run in the API                        |
| apps/admin/src/lib/use-server-list.ts                | `useServerList`: loads the page the table's URL describes, aborting superseded requests                           |
| apps/admin/src/lib/use-collection-view.ts            | `useCollectionView`: list, dialog target, save, delete and publish for a CollectionManager view                   |
| apps/admin/src/lib/use-singleton-editor.ts           | `useSingletonEditor`: load, dirty state, save and publish for home, about and resume                              |
| apps/admin/src/lib/use-form-dialog.ts                | `useFormDialog`: form state, save and error handling for every form dialog                                        |
| apps/admin/src/components/form/                      | `FormDialog`, `Field`, `StringListField`, `CheckboxField`, `MediaField`, `PublishStateSelect`                     |
| apps/admin/src/components/<feature>/                 | `<feature>-view.tsx` (state and table) and `<entity>-form-dialog.tsx` (the form)                                  |
| apps/admin/src/lib/api-client.ts                     | Authenticated API client communicating with backend                                                               |
| apps/admin/src/constants/                            | API base URL (`NEXT_PUBLIC_BASE_URL`) and sidebar navigation                                                      |
| apps/admin/src/styles/globals.css                    | Global styles and design tokens                                                                                   |
| apps/admin/src/styles/tokens.css                     | Admin token layer: surfaces and fields, type scale, control sizes, radius, shadow, motion, layering, input border |
| apps/admin/src/components/access-rules/              | `/access-rules`: ADMIN only list and form for the API's allow and block rules (IP, CIDR, user agent)              |
| apps/admin/app/design/                               | Hidden `/design` page (not in navigation) that shows every token in light and dark                                |

## Commands

```bash
# Dev server
pnpm --filter admin dev

# Build
pnpm --filter admin build

# Lint
pnpm --filter admin lint
```

## Conventions

- All CMS functionality requires authenticated sessions verified by the backend.
- Backend authorization is authoritative; never rely solely on client role checks or hidden buttons.
- The API is the ONLY source of truth for business data; never use mock, sample, or fallback business data.
- Empty API responses render clear empty states, while errors render actionable error alerts with retry triggers.
- Use the built in DataTable controls for search, filters, pagination, and sorting rather than separate custom toolbars.
- Lists search, filter, sort and page in the API, never in the browser. A view calls `useServerList(<feature>Actions.list, LIST_OPTIONS)` (`src/lib/use-server-list.ts`); `toListQuery` (`src/lib/list-query.ts`) turns the table's URL parameters into the API's (`pageSize` to `limit`, `order` to `sortOrder`, column and filter ids to API fields). No `limit` is sent unless the editor changes the page size, so the API default of 10 applies. After a save, delete or publish toggle, call `reload()` rather than patching rows locally, so totals and page contents stay right.
- Every list request takes an `AbortSignal`. `useServerList` and `useLatestRequest` abort the request before the next one starts; `adminFetch` reports that as `{ aborted: true }` with no error, and loaders return early on it.
- Only columns the API whitelists in its `*_SORT_FIELDS` may be sortable (`sortable: true` on a `CollectionManager` column); any other `sortBy` is a 400.
- The media library and picker are grids, not tables: `useMediaLibrary` (`src/lib/use-media-library.ts`) searches in the API (debounced) and appends pages with "Load more".
- Sidebar remains fixed on the screen while main content scrolls smoothly.
- Types come from `packages/types`: API shapes from `types/api` (`ListResult`, `FetchResult`, `UserRecord`), enums from `types/enums`, and admin props and view state from `types/components/admin`. Never declare a type in this app.
- Same layout and conventions as apps/client: code lives in `src/`, imports are bare (`components/...`, `lib/...`, `actions/...`), and class names are joined with `classNames` from `utils/classNames`.
- `button`, `input`, `label` and `textarea` come from `packages/ui` (`ui/button`, ...), shared with apps/client. Only admin specific primitives (`badge`, `dialog`, `form-error`) live in `src/components/ui`.
- Components never call `adminFetch` directly; they call the feature's functions in `src/actions`.
- Every route has a `loading.tsx` that renders its page skeleton from `src/components/skeletons.tsx`, and each view shows the same skeleton on its first load (never placeholder values like 0). Reloads keep the current content on screen.
- While the saved session is checked, `AdminShell` renders `StudioBoot` (`src/components/shell/studio-boot.tsx`): the shell as a skeleton with a progress bar along the top and the current step named in the page title spot, driven by `stage` from `useAuth()` (`session`, `access`, `ready`, `signed-out`). A refused session keeps its reason in `accessError`, which the login page shows.

## Gotchas

- Client side checks alone do not grant administrative access; apps/server enforces all RBAC rules.
- `next.config.ts` sets `experimental.instantInsights.validationLevel: 'manual-warning'`: `AdminShell` renders pages only after client-side Firebase sign-in, so the server never renders them and implicit instant-navigation validation would flag every route as a dropped segment.
- Page content scrolls inside `<main>`, which is `relative` so absolutely positioned elements (such as `sr-only` text) stay inside it instead of stretching the document past the fixed shell.
- The resume upload accepts only a PDF of at most 10 MB (checked before uploading, and again by the API on save) and stores it in the `resume` S3 folder. The file card shows `downloadFileName`, the name visitors' browsers save it as.
- Fonts: the admin uses Plus Jakarta Sans for body, headings and mono (`app/layout.tsx` loads it; `src/styles/globals.css` points `--font-sans`, `--font-display` and `--font-mono` at it). Plus Jakarta Sans has no monospace cut, so the same file sets `tabular-nums` on `.font-mono`, `pre`, `kbd`, `code`, `samp` and tables. The client keeps Geist, Bricolage Grotesque and Geist Mono from `packages/ui/style.css`; don't change those shared tokens for the admin.
- Design tokens: `src/styles/tokens.css` is imported after `ui/style` and overrides the shared tokens only for the admin, in both `:root` and `.dark` (outside any `@layer`, or the shared rules would win). Use the type steps `text-caption`, `text-small`, `text-body`, `text-subheading`, `text-title` and `text-headline` (none under 12px), control heights `h-control-sm|md|lg` (32, 36, 40px), `h-row` for table rows (40px) and `shadow-overlay` as the only shadow. Control borders use `border-input`, and fields fill from `--field-bg`. `text-small` and `text-headline` exist only here, so shared components in `packages/ui` must not use them (a test fails if they do). Check any change on `/design`; `apps/e2e/tests/admin/design-tokens.spec.ts` tests its contrast, focus and axe results in both themes.
- Flat navy theme: solid panes, no blur and no glow. `tokens.css` sets `--background`, `--surface`, `--surface-strong`, `--card`, `--popover`, `--sidebar` and `--field-bg` in both themes (navy in dark, white in light); text, the signal red and the focus ring are the client's (`packages/ui/style.css`). Text fields, field rows and the select button fill from `--field-bg`, which is the pane's own fill, and buttons that carry an `h-control-*` or `size-control-*` class are pills while text fields, textareas and the select and date buttons (the `field-control` class in `ui/select`) use `rounded-md`. Inside a `form` or an element with `data-fields` (the `EditorPanel`) those fields share one height (2.625rem), 0.625rem by 1rem padding and the body text size; elsewhere, such as the table toolbar and pager, they stay compact. Dropdown panels (`role=listbox`, `role=menu`) and their rows share the same corners. Cards, panels, table frames (`data-slot='table-frame'`), the save bar, media tiles and thumbnails and the dashboard and settings cards also use `rounded-md`; dialogs, the command palette, navigation, user menu, banners and toasts keep larger corners, and buttons and badges are pills. All of it is rules at the end of `tokens.css`, so the shared components and the client keep their own shape. `--radius` is 0.75rem. Panel borders (`--border` 6%, `--border-strong` 12%) are softer than the client's so panes read by fill, and control outlines (`--input`, in the first `:root` and `.dark` blocks) are the same soft 12% as the header search, a deliberate choice below the 3:1 WCAG asks for input boundaries, so the keyboard focus ring (3:1, tested in `design-tokens.spec.ts`) is what marks a field. `shadow-overlay` is the only shadow, glow shadows are none, and `uppercase` and wide tracking are neutralised so labels stay in sentence case.
- Glass mode: the Layers button in the top bar (or the command palette) adds a `glass` class to `<html>` and stores `kp.admin.glass` (`on` or `off`, default on; the inline script in `app/layout.tsx` applies it before first paint). `src/styles/glass.css` then makes surfaces that carry `data-glass` (sidebar, top bar, mobile nav, save bar), `data-glass='raised'` (dialogs, the command palette, the user menu, toasts), `role=listbox`, `role=menu` and `data-slot='popover-panel'` translucent with a blur over a fixed red and navy glow. Cards, tables and fields stay solid. It falls back to solid panes for `prefers-reduced-transparency` and browsers without backdrop blur. Keep `backdrop-filter` out of `tokens.css`.
- Command palette (`Ctrl+K`): besides pages and commands it searches records in the API (`SEARCH_SOURCES` in `src/lib/search-sources.ts`, one request per kind, debounced), where Enter or a click opens the record's view page (messages and media, which have none, open their list filtered to the match), with Edit and Delete buttons per result and `New ...` commands. Edit and New open dialogs through `?edit=<id>` and `?new=1`, read by `useDeepLink` (`src/lib/use-deep-link.ts`); a delete raises `DATA_CHANGED_EVENT` so a visible list reloads. Add a new kind of record to `SEARCH_SOURCES`.
- View pages: clicking a table row opens `/view/<kind>/<id>`, a read only page (`RecordView` in `src/components/records/`) driven by `RECORD_VIEWS` in `src/lib/record-views.ts` (fields are declared per kind: label, key, type). Rows get this through `CollectionManager`'s `viewHref` and the table's `onRowClick` (`packages/ui`, ignores clicks on controls inside the row). Edit and Delete sit in each row's three dot `RowMenu` (`src/components/cms/row-menu.tsx`, rendered in a portal because the table frame clips overflow); tests open it with `chooseRowAction` (Vitest) or `rowAction` (Playwright). A new kind of record needs an entry in `RECORD_VIEWS`, a `viewHref` on its `SEARCH_SOURCES` entry and a `RecordKind`.
- Dashboard: `DashboardView` loads independent blocks (`useDashboardBlocks`, `src/lib/dashboard-loaders.ts`), so one failing block never hides the rest. The first screen holds what you act on: the inbox (unread messages oldest first, with how long each has waited), the to finish list (drafts by name and empty sections, each linking to its editor through `?edit=` or `?new=`), API health with traffic (requests in 24 hours, error rate and average response, the last two over everything recorded) and content freshness (amber after 180 days). The activity chart counts 14 local days with one `limit=1` request per day per source (changes need the audit log, which is ADMIN only: on a 403 the chart shows messages alone). Charts are inline SVG or CSS, with no chart library and no sample data. Panels sit in `items-start` grids, so a short card never stretches to match a tall neighbour.
- Home, About and Resume use `SingletonEditor`: the form is one column of `EditorPanel` sections and a sticky right rail (`aside` named "Preview and status") holds the Publishing card, an optional `rail` (the image picker) and a `preview` that renders the fields as typed (`home-preview.tsx`, `about-preview.tsx`, `resume-preview.tsx`; empty fields render nothing). The preview is approximate, because the client site has its own fonts.
- Destructive actions require confirmation dialogs before invoking server mutations.
- `CollectionManager` shows Published and Draft labels for the on and off state; pass `statusLabels` (`on`, `off`, `turnOn`, `turnOff`) for a collection whose switch means something else, as the access rules list does with Enabled and Disabled.
- While the studio is open, `useSessionWatch` (`src/lib/use-session-watch.ts`) asks `/auth/me` every minute and on window focus: a 401 signs the person out with the API's reason, any other failure changes nothing, and a changed role is applied.
- Signing in returns to the page in `next`. Read it only through `destinationFrom` (`src/lib/destination.ts`), which refuses addresses outside this site.
- `DataTable` waits 300ms after typing before a server search, and moves back to the last page when rows are removed from under the current one. Tests await the URL change.
- Form choices and dates use `Select` (`ui/select`) and `DatePicker` (`ui/date-picker`), never a native `<select>` or `type='date'`. End to end tests pick an option by clicking the button, then `page.getByRole('option', …)`.
- `DialogContent` defaults to `max-w-lg`; pass `max-w-*` in its `className` for a wider dialog (`classNames` merges them, so yours wins).
- Status badges use the `*-ink` text colors (`text-success-ink`, `text-warning-ink`, `text-destructive-ink`, from `packages/ui/style.css`), which keep 4.5:1 on the tinted fill in light mode.
- Sign in uses the Firebase client SDK (`src/lib/firebase.ts`, `src/lib/auth.tsx`). Set `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID` and `NEXT_PUBLIC_FIREBASE_APP_ID` (build time values).
- `adminFetch` gets the token from the signed in Firebase user, so it only authenticates in the browser. Do not call it from server actions or `'use cache'` functions.
- The API rejects unknown fields. Send payloads through `pickFields(data, DTO_FIELDS.<entity>)` (`pickFields` from `src/lib/utils.ts`, `DTO_FIELDS` from `types/api`); `createCollectionActions` in `src/actions/collection.ts` does this for collections. A server contract test fails if `DTO_FIELDS` drifts from the DTOs.
- `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST` connects sign in to the Firebase Auth emulator. It exists for apps/e2e and CI only; never set it in a deployment.
- Content security policy: `proxy.ts` gives every page a fresh nonce and a policy that only runs scripts carrying it (`'strict-dynamic'`), with connections limited to the API, Firebase Auth, the S3 upload host (built from `S3_BUCKET` and `AWS_REGION`, both required) and Sentry. Nonces need per-request rendering, so `app/layout.tsx` reads the nonce for its inline theme script and sets `export const instant = false`. A new third-party script or endpoint must be added to `proxy.ts`, or the browser blocks it; `apps/e2e/tests/admin/content-security-policy.spec.ts` fails on any violation. Zod runs with `z.config({ jitless: true })` so it never probes for eval.
- Images: media renders through `next/image`, and the optimizer only accepts the CDN host from the required `CDN_URL` (build time), with `dangerouslyAllowLocalIP` on because the EC2 resolver (DNS64) answers with `64:ff9b::` addresses that Next 16 otherwise refuses as private. Use `fill` with a `sizes` hint inside a `relative` box. The policy's `img-src` is `'self' blob: data:`, so a raw `<img>` pointing at another host is blocked. The OpenGraph image is picked from the media library only; there is no URL field, and the API rejects any URL not on the CDN.
- Tests: `pnpm --filter admin test` (Vitest, React Testing Library, MSW in `test/`). The MSW server fails any request a test didn't declare.

## Agent skills

- [nextjs-app-router-patterns](~/.agents/skills/nextjs-app-router-patterns/): Next.js App Router and server actions
- [react](~/.agents/skills/react/): Modern React patterns and state handling
- [tailwindcss](~/.agents/skills/tailwindcss/): Tailwind CSS utility styling
- [ui-ux-pro-max](~/.agents/skills/ui-ux-pro-max/): Production grade CMS interfaces and UX density
- [vercel-composition-patterns](~/.agents/skills/vercel-composition-patterns/): Clean component composition and performance
- [web-design-guidelines](~/.agents/skills/web-design-guidelines/): Design review and UX best practices

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
