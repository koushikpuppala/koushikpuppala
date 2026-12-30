# Scope: Admin studio revamp

A full visual and flow revamp of `apps/admin`, the private CMS where you manage your portfolio content, media, messages, users and system health. It stays a single owner studio: dense, calm, keyboard friendly, and in the public site's design language with its own typeface.

**Build approach:** Tracer Bullet (prove one real screen end to end through the new shell, tokens and patterns, then thicken the same thread across the rest).
**Workflow:** Beta (after develop, run `/check verify`, then `/test`). The project default level of rigor. `/architect` is the recommended first stop for a feature with a real decision, but skippable when you already know the build. Any feature can carry its own tag (e.g. `· GA`) to do more or less.

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

**Ground rules that apply to every row:** the admin stays shippable after each slice (it deploys on its own). No mock data, the server API stays the source of truth. Every new type goes in `packages/types`. Shared pieces go in `packages/ui`. Focus rings use the `focus-ring:` variant. Accessibility target is WCAG 2.2 AA. Phone use is occasional (messages, dashboard, quick edits): those screens get a full phone layout, while wide tables may scroll inside their own container. There is no deadline, so slices ship one at a time.

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| A | Admin shell, dashboard, content, media, messages, users, audit logs, API metrics, settings, login | Existing | existing |
| 1 | Design tokens & typography | Foundation | done |
| 2 | App shell & navigation | Foundation | planned |
| 3 | Feedback system (toasts) | Foundation | planned |
| 4 | Theme toggle | Foundation | planned |
| 5 | Table & list patterns | Foundation | planned |
| 6 | Form, dialog & unsaved changes guard | Foundation | planned |
| 24 | Stitch designs for every page | Foundation | planned |
| 25 | Admin pages and CRUD behavior | Foundation | in-progress |
| 7 | Projects screen (tracer) | Slice 1 | planned |
| 8 | Dashboard | Slice 2 | in-progress |
| 9 | Other content collections | Slice 3 | planned |
| 10 | Singleton pages & draft preview | Slice 4 | planned |
| 11 | Bulk actions & saved filters | Slice 5 | planned |
| 12 | Media library | Slice 6 | planned |
| 13 | Messages & users | Slice 7 | planned |
| 14 | Audit logs & API metrics | Slice 8 | planned |
| 15 | Settings | Slice 9 | planned |
| 16 | Error boundaries, empty states & accessibility sweep | Slice 10 | planned |
| 17 | Keyboard shortcuts | Slice 11 | planned |
| 18 | Inline editing in tables | Slice 11 | planned |
| 19 | Undo after delete | Slice 11 | planned |
| 20 | Login screen | Slice 9 | in-progress |
| 21 | SEO and metadata on every page | Slice 9 | planned |
| 22 | Auth refusal codes in the API | Slice 9 | planned |
| 23 | One session per sign in | Slice 9 | in-progress |

## Existing

### A. Current admin · existing
Pre revamp admin: fixed sidebar and top bar with command palette, dashboard, content singletons (home, about, resume), collections (projects, experience, education, services, social), media grid, messages, users, audit logs, API metrics, settings, login, and loading skeletons on 16 routes. It uses the shared `DataTable`, `CollectionManager` and `FormDialog` patterns. Gaps found in the scan: no toast system, no visible theme control, only a root error page, thin responsive handling for wide tables, and form code that may still be duplicated across entity dialogs. code in `apps/admin/`

## Foundations

### 1. Design tokens & typography · done
Define the dense, calm visual language: neutral scale, one accent, spacing, radius, type scale and tabular numerals, all as Tailwind v4 tokens shared with the client's design language but using Plus Jakarta Sans. Spec: [0001](../../specs/admin/0001-admin-design-tokens-typography.md)
**Done when:** tokens cover color, type, spacing, radius, shadow and focus for light and dark, and one sample screen uses only tokens with no raw values.
- [x] Design it (spec): `/architect design tokens & typography`
- [x] Build it: `/develop design tokens & typography`
  - [x] Token layer, heading style, font subset and the client CSS baseline (AC-1, AC-2, AC-4, AC-11)
  - [x] Type scale and removal of arbitrary and sub 12px text (AC-3)
  - [x] Control, row, layout, shadow, motion tokens and shared component migration (AC-1, AC-2, AC-5)
  - [x] `/design` reference page (AC-6, AC-10)
  - [x] Lint rule, admin only name test, contrast and axe checks, client diff (AC-2, AC-7, AC-8, AC-9)
- [x] Verify it: `/check verify design tokens & typography`
- [x] Test it: `/test design tokens & typography`

### 2. App shell & navigation · needs a decision
Rework the fixed sidebar, top bar, command palette and mobile navigation so moving around feels fast and works on small screens. Page content keeps scrolling inside the main area.
**Done when:** every route renders in the new shell, the sidebar collapses, the command palette reaches every page by keyboard, and the shell works from phone width up.
- [ ] Design it (spec): `/architect app shell & navigation`

### 3. Feedback system (toasts) · needs a decision
One consistent place for save, delete, upload and error messages, replacing scattered inline notices where a toast fits better.
**Done when:** success and error results from a save show a toast that screen readers announce, can be dismissed by keyboard, and never hides a blocking error.
- [ ] Design it (spec): `/architect feedback system`

### 4. Theme toggle
A visible light, dark and system control that remembers the choice and avoids a flash on load.
**Done when:** a user can pick light, dark or system from the top bar, the choice survives a reload, and no flash of the wrong theme appears.
- [ ] Build it: `/develop theme toggle`
- [ ] Verify it: `/check verify theme toggle`
- [ ] Test it: `/test theme toggle`

### 5. Table & list patterns · needs a decision
Settle one dense table and toolbar pattern in `packages/ui` that every list uses, with sort, search, filter, loading, empty and error states and a layout that survives narrow screens.
**Done when:** the shared table works at phone width without page overflow, shows distinct loading, empty and error states, and every list screen can use it.
- [ ] Design it (spec): `/architect table & list patterns`

### 6. Form, dialog & unsaved changes guard · needs a decision
Unify how forms and dialogs look and behave, and warn before leaving a form with unsaved edits.
**Done when:** every form dialog shares one layout and validation display, focus is trapped and restored, and leaving a dirty form asks first.
- [ ] Design it (spec): `/architect form, dialog & unsaved changes guard`

### 24. Stitch designs for every page · Prototype
Design all 17 admin routes in Stitch on the client palette before the page slices build them, so every later row builds from a design you have already looked at. Reuse the "Folio Desk Admin - Client Palette" project and its dark and light design systems. The dashboard, sign in and light Projects screens exist already; the dark Projects screen needs a redo (full sidebar, one line top bar, unclipped filter).
**Done when:** each route (dashboard, login, home, about, projects, experience, education, skills, resume, social channels, media, inquiries and messages, users and permissions, audit logs, API telemetry, access rules, site metadata and SEO) has a dark and a light desktop screen, a 390px phone screen, its create or edit dialog (or the editor layout for the single page routes), and an empty and an error state, all using the real navigation names and the client colors.
- [ ] Design it in Stitch: only the patterns that are new, per [0001](../../specs/admin/0001-admin-pages-and-crud/index.md); the other pages reuse them and are built from the spec (Stitch times out on most calls, so screens are made one at a time after a rest)
  - [x] Content pages, dialogs, delete confirm, phone card list, empty and error states
  - [x] Inquiries, Users, Audit logs, API telemetry, Access rules, Site metadata and SEO (dark, content only)
  - [ ] Media library (grid with detail side panel), which timed out four times
  - [ ] Dark Projects list redo, light Home, dark Edit project (timed out; check the project for strays)

### 25. Admin pages and CRUD behavior · in-progress
One set of rules for what each admin page shows and how create, edit, delete and publish work: dialogs for short forms and full pages for long ones, delete confirms by name, a leave guard on every editor, card rows on phones, and shared loading, empty and error states. Spec: [0001](../../specs/admin/0001-admin-pages-and-crud/index.md). Row 24's Stitch designs and rows 5, 6, 9, 10 and 12 to 16 follow its page table. Code in `apps/admin/src/components/projects/`, `apps/admin/src/components/cms/editor-page.tsx`, `apps/admin/src/lib/use-leave-guard.ts` and `apps/admin/src/lib/toast.tsx`.
**Done when:** all 17 acceptance criteria in the spec hold on every page in light and dark and at 390px, and the Projects page proves the shared pattern end to end.
- [x] Design it (spec): `/architect ask questions for each page what to show and how to show`
- [ ] Build it: `/develop admin pages and CRUD behavior`
  - [x] Shared pieces: leave guard, sticky save bar and full page editor layout, delete confirm by name, shimmer skeleton, phone card rows (AC-3, AC-6 to AC-9)
  - [ ] Projects end to end as the tracer (done), then Experience, Education, Skills and Social (AC-1 to AC-5)
  - [ ] Editors: Home, About, Resume and Settings with the path picker and preview (AC-7, AC-16)
  - [ ] Media, Inquiries, Users and Access rules, Audit logs, API telemetry (AC-10 to AC-14)
  - [ ] Dashboard order, then the phone, states and accessibility sweep on every page (AC-8, AC-9, AC-15, AC-17)
- [ ] Verify it: `/check verify admin pages and CRUD behavior`
- [ ] Test it: `/test admin pages and CRUD behavior`

## Slice 1: Projects screen (tracer)

### 7. Projects screen (tracer) · needs a decision
The thinnest real thread: revamp the projects list and its edit dialog on the new shell, tokens, table, form pattern and toasts, against the real API. This proves the whole new stack works before anything else moves.
**Done when:** you can list, search, create, edit, reorder or hide, and delete a project in the new design, with toasts, an unsaved changes guard and working keyboard and phone layouts.
- [ ] Design it (spec): `/architect projects screen`

## Slice 2: Dashboard

### 8. Dashboard · in-progress
Redesign the home screen into a calm overview on the new design tokens: what needs attention, recent messages and changes, and system health. Picked up next by request, ahead of the shell, toasts and table rows it would normally follow. Spec: [0002](../../specs/admin/0002-admin-dashboard-redesign.md) · code in `apps/admin/src/components/dashboard/`
**Done when:** the dashboard is redesigned on the new tokens, shows real counts, health and recent activity, handles a failed API call with a clear state, and reads well on phone.
- [x] Design it (spec): `/architect dashboard`
- [ ] Build it: `/develop dashboard`
  - [x] Block loader hook, types and the contacts block end to end (AC-4, AC-5, AC-12)
  - [x] Remaining blocks, health fix and the attention strip (AC-1, AC-2, AC-3, AC-7)
  - [x] Header, token restyle, desktop and phone layout, skeletons (AC-6, AC-8, AC-9, AC-10, AC-11)
  - [ ] Tests: component, rewritten metrics tests, e2e with axe (AC-1 to AC-12)
- [ ] Verify it: `/check verify dashboard`
- [ ] Test it: `/test dashboard`

## Slice 3: Other content collections

### 9. Other content collections
Move experience, education, services and social links onto the same pattern proven by projects.
**Done when:** all four screens use the shared table and form pattern, show toasts, and no entity dialog keeps its own duplicated form code.
- [ ] Build it: `/develop other content collections`
- [ ] Verify it: `/check verify other content collections`
- [ ] Test it: `/test other content collections`

## Slice 4: Singleton pages and preview

### 10. Singleton pages & draft preview · needs a decision
Revamp home, about and resume editing, and add a way to see content as visitors will before you publish.
**Done when:** each singleton edits in the new design with an unsaved changes guard, and you can preview a draft without publishing it.
- [ ] Design it (spec): `/architect singleton pages & draft preview`

## Slice 5: Bulk actions and saved filters

### 11. Bulk actions & saved filters · needs a decision
Select many rows to publish, hide or delete in one step, and remember filters and sort per table.
**Done when:** selecting rows offers bulk actions with a confirmation and a result toast, and a table reopens with your last filter and sort. Server side authorization still applies to each bulk action.
- [ ] Design it (spec): `/architect bulk actions & saved filters`

## Slice 6: Media

### 12. Media library · needs a decision
Revamp the media grid and picker: clearer upload progress, search, filters, and detail view, with presigned upload rules unchanged.
**Done when:** uploads show progress and failure states, media can be searched and filtered, and the picker modal matches the new design.
- [ ] Design it (spec): `/architect media library`

## Slice 7: Messages and users

### 13. Messages & users
Move the contact messages and users screens to the shared table, dialogs and toasts.
**Done when:** both screens use the shared patterns, messages can be read and handled from phone width, and user role changes still enforce server side checks.
- [ ] Build it: `/develop messages & users`
- [ ] Verify it: `/check verify messages & users`
- [ ] Test it: `/test messages & users`

## Slice 8: Audit logs and API metrics

### 14. Audit logs & API metrics
Bring these read mostly screens onto the shared table, with clearer detail views and metric tiles.
**Done when:** both screens use the shared table, auto refresh does not reset filters, and detail dialogs match the new form and dialog pattern.
- [ ] Build it: `/develop audit logs & API metrics`
- [ ] Verify it: `/check verify audit logs & API metrics`
- [ ] Test it: `/test audit logs & API metrics`

## Slice 9: Settings and login

### 15. Settings
Revamp the SEO, metadata and Open Graph settings cards. The login screen moved to row 20.
**Done when:** settings save with toasts and an unsaved changes guard, on the new tokens.
- [ ] Build it: `/develop settings`
- [ ] Verify it: `/check verify settings`
- [ ] Test it: `/test settings`

### 20. Login screen · in-progress
A new two side sign in screen in the style of the Factory ERP login: a brand panel with one large line illustration on the left, the form on the right, in both light and dark themes on the admin tokens, with your own logo and the product name "Folio Desk" in place of "Content Studio". It keeps the current behavior (email and password, Google, access refused reason, return to the page in `next`). Focus rings and outlines appear for keyboard use only, and corners are `rounded-md` or `rounded-lg`. Picked up next by request, ahead of the rest of Slice 9. The design is made in Stitch from `.stitch/DESIGN.md` and approved by you before any code changes, as in spec [0003](../../specs/admin/0003-admin-stitch-revamp-plan.md). Spec: [0004](../../specs/admin/0004-admin-login-screen/index.md) · code in `apps/admin/src/components/auth/login-view.tsx`
**Done when:** you approved the Stitch screens (desktop and phone, light and dark), login matches them using only tokens and `packages/ui`, loading, field error, refused access and ended session states all show clearly, no ring or outline shows on a click or tap, and keyboard and axe checks pass in both themes.
- [x] Design it (spec): `/architect login screen`
- [x] Build it: `/develop login screen`
  - [x] Notice contract: types, `describeAuthFailure`, auth context, session watch, attempt guard (AC-5 to AC-10, AC-21)
  - [x] Form column thread: new `LoginView`, inline validation, the three notices, Try again, focus, wrong password end to end (AC-2 to AC-6, AC-8, AC-10, AC-15, AC-16, AC-19, AC-20)
  - [x] Split layout, brand panel, illustration and phone layout (AC-1, AC-13, AC-14, AC-17)
  - [x] Boot screen and the Folio Desk rename in all 7 places (AC-11, AC-12)
  - [x] Server refusal: an account that is not ACTIVE is refused at `POST /auth/login` and records nothing, with the server tests (AC-22, AC-6)
  - [x] Narrow the API sentence rule on `/auth/login` to the inactive sentence only, with its unit test (AC-6)
  - [x] Tests and checks: axe, keyboard, no ring after a click, phone, session ended return (AC-1, AC-2, AC-4, AC-9 to AC-18)
- [x] Verify it: `/check verify login screen`
- [ ] Test it: `/test login screen`

### 21. SEO and metadata on every page
Every admin route gets its own title and description, and the whole studio stays out of search engines because it is a private site. The root layout already sets a title template and `noindex`; this row checks every route, including login, not found and error pages, and adds a test so a new page cannot ship without them.
**Done when:** each route has a distinct title and description, `noindex` still applies everywhere, and a test fails if a route has none.
- [ ] Build it: `/develop seo and metadata on every page`
- [ ] Verify it: `/check verify seo and metadata on every page`
- [ ] Test it: `/test seo and metadata on every page`

### 22. Auth refusal codes in the API · from spec 0004
Have `apps/server` send a machine readable code with every auth refusal (inactive account, revoked session, role refused), so the admin stops matching the server's sentence to choose a message. The change adds a field and must work with the previous release running beside the new one.
**Done when:** each auth refusal response carries a stable code, the admin maps messages by code, no client code matches on the text of a server sentence, and the previous admin release still works against the new server.
- [ ] Build it: `/develop auth refusal codes in the API`
- [ ] Verify it: `/check verify auth refusal codes in the API`
- [ ] Test it: `/test auth refusal codes in the API`

### 23. One session per sign in · in-progress · from spec 0004
Give every sign in its own session so that signing out and signing in again at once, two devices signing in together, or an admin ending a session can never refuse a new sign in. The API makes an id per sign in and the admin sends it with every request. Login also accepts only a sign in from the last 5 minutes, so an ended device cannot sign itself back in. Everyone signs in once when it goes live. Spec: [0005](../../specs/admin/0005-session-identity/index.md) · code in `apps/server/src/modules/auth/` and `apps/admin/src/lib/auth.tsx`
**Done when:** two sign ins by one account in the same second are two separate sessions, signing out and in again at once works in the browser and in the API tests, a guarded route refuses a missing, unknown or foreign session id with the one sentence, an ended session cannot be revived from a refreshed token, and the end to end tests no longer wait for the clock.
- [x] Design it (spec): `/architect the session key would need more than the second`
- [x] Build it: `/develop one session per sign in`
  - [x] Server thread: types, session service keyed by id, the guard, login and logout, the recent sign in rule (AC-1 to AC-9, AC-15)
  - [x] Test helpers on real logins and the server end to end cases, including the identical token case (AC-1 to AC-7, AC-15, AC-16)
  - [x] Admin cookie, header, sign out rules and the multi tab retry (AC-10, AC-11)
  - [x] Browser tests: drop the clock waits and add the sign out then sign in at once test (AC-4, AC-14)
- [ ] Verify it: `/check verify one session per sign in`
- [ ] Test it: `/test one session per sign in`

## Slice 10: Hardening

### 16. Error boundaries, empty states & accessibility sweep · needs a decision
Add per route error handling with retry, consistent empty states, and a full WCAG 2.2 AA pass with axe checks in the end to end suite.
**Done when:** a failing route shows a local error with retry instead of the root page, every list has a useful empty state, and axe reports no serious issues on every admin route.
- [ ] Design it (spec): `/architect error boundaries, empty states & accessibility sweep`

## Slice 11: Power use

### 17. Keyboard shortcuts · needs a decision
Shortcuts for save, new and search, shown in the command palette and a help list, without clashing with browser or screen reader keys.
**Done when:** save, new and search work by keyboard on every list and form, the shortcuts are listed in one place, and none fire while typing in a field.
- [ ] Design it (spec): `/architect keyboard shortcuts`

### 18. Inline editing in tables · needs a decision
Change simple fields such as a title or publish state straight in the table row without opening a dialog.
**Done when:** a row field can be edited in place with keyboard and mouse, saves with a toast, rolls back with a clear error if the server rejects it, and works with the unsaved changes guard.
- [ ] Design it (spec): `/architect inline editing in tables`

### 19. Undo after delete · needs a decision · GA
Let a deleted item be restored for a short time. This needs a soft delete in the API and database, so it touches `apps/server` and `packages/prisma`. Every migration must also work with the previous release (add first, remove one release later).
**Done when:** deleting an item shows an undo toast, undo restores it exactly, expired items are removed for good, and role checks still run on the server for delete and restore.
- [ ] Design it (spec): `/architect undo after delete`

## Deferred
Out of scope for this pass, kept so the plan stays honest. Say so if a capability above should move here.
- Remove the unused `sessions.token_hash` column one release after row 23 ships (add first, remove one release later). From spec 0005.
- Mark the current session in the sessions list, and let an owner list or end their own sessions (both routes are ADMIN only today). From spec 0005.

## Legend

**The decision box.** Every feature carries exactly one, the sub task whose label ends with `(spec)`. Its wording varies, so skills locate it by that `(spec)` suffix, never by an exact label. Every other box is an execution box and `/architect` never ticks one.

**Feature lifecycle**:

| State | Set by | The feature shows |
|---|---|---|
| `planned` · needs a decision | `/scope` | one box: `Design it (spec): /architect <feature>` |
| `in-progress` (designed) | `/architect` at spec capture | `Design it` ticked; spec linked; `Build it: /develop <feature>` with 2 to 5 milestones; closing boxes for the tier |
| `in-progress` (building) | `/develop` | milestone boxes tick one by one; code pointer filled |
| `in-progress` (verified) | `/check verify` | `Build it` and milestones ticked; `Verify it` ticked |
| `done` | you, when you decide it is | boxes you ran ticked; at Beta the suggested point is after `/test` |

- **Next step** is the first unticked box.
- **needs a decision** means run `/architect` first; otherwise go straight to `/develop`.
- **Atomic build tasks live in the spec's `## Build plan`**, not here.
- **Status** goes `planned`, `in-progress`, `done`, plus `existing` (before the workflow) and `dropped` (kept for history).
- **Workflow** is the project default (Beta): `/check verify` then `/test` after `/develop`.
