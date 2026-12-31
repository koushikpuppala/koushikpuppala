# Security Best Practices Report

Scope: the whole monorepo on branch `revamp/6.x`, reviewed on 23 Oct 2026. The NestJS API (`apps/server`, Express platform), both Next.js 16 apps (`apps/client`, `apps/admin`), the Docker images and deploy workflows, and the git history. Guidance used: the Express, Next.js, React and general web frontend security specs. There is no NestJS-specific spec, so Nest patterns were judged against the Express spec plus Nest's own conventions.

## Executive summary

The application code is in good shape. Authentication and authorization are enforced on the server for every route by default. There are no injection sinks, and errors, logs, uploads and the two shared-secret endpoints are handled carefully.

The one urgent item is outside the current code: **MongoDB Atlas credentials from 2021 are still readable in the history of this public GitHub repository** (F1). Whether that matters depends on whether that database user still exists, so check and rotate it first.

The remaining items harden the two web apps: lock the Next.js image proxy down to your own storage host (F2), add a Content Security Policy, starting with the admin studio (F3), and confirm how client IPs reach the API in production (F4).

| ID  | Severity                        | Finding                                                                    |
| --- | ------------------------------- | -------------------------------------------------------------------------- |
| F1  | Critical (until confirmed dead) | MongoDB credentials in public git history                                  |
| F2  | Medium                          | Next.js image optimizer accepts any HTTPS host (both apps)                 |
| F3  | Medium                          | No Content Security Policy on the client or admin app                      |
| F4  | Medium (verify)                 | Rate limits and logged IPs depend on an edge proxy that is not in the repo |
| F5  | Low                             | API's relaxed CSP for the docs pages applies to every route                |
| F6  | Low                             | Two dependency advisories, neither reachable at runtime                    |
| F7  | Low                             | CORS allows credentials although the API uses bearer tokens                |

---

## Critical

### F1. MongoDB credentials are in the public git history

- **Rule:** NEXT-SECRETS-001 (secrets must not be committed)
- **Impact:** anyone can read the username and password for the `koushikpuppala.roz0g.mongodb.net` Atlas cluster from this public repo; if that user still exists, they can read or change that database.
- **Evidence:** the repository is public (`gh repo view` reports `PUBLIC`), and the history contains these commits:

  | Commit    | Date       | File                                | What it holds                                                  |
  | --------- | ---------- | ----------------------------------- | -------------------------------------------------------------- |
  | `7a533d3` | 2021-05-16 | `.env` (added)                      | `MONGODB_URL`, `MONGODB_DATA`, `MONGODB_PASS`, all with values |
  | `a5f16f9` | 2021-06-11 | `.env` (removed), `src/config.js`   | a `mongodb+srv://user:password@...` URI hardcoded              |
  | `a2204b9` | 2021-08-22 | `server/config.js`, `src/config.js` | the same URI hardcoded                                         |
  | `6fb5e94` | 2022-06-06 | `server/config.js`                  | the same URI hardcoded                                         |

  All four are reachable from `origin/master`.

- **Current state:** today's stack uses PostgreSQL. Nothing in the repo references MongoDB, and `.env*` files are now ignored (`.gitignore:32`), so the leak is historical only.
- **Fix:**
  1. In MongoDB Atlas, delete that database user, or the whole cluster if it is no longer used. Changing the password also works. This is the step that removes the risk.
  2. Optional: rewrite history with `git filter-repo` and force push. This does not un-leak anything that is already public (forks, clones, caches), and it rewrites every commit hash, so do step 1 either way.
- **Mitigation:** add a secret scanner to CI, such as GitHub secret scanning with push protection (free for public repos) or `gitleaks`, so this can't happen again.
- **False positive notes:** if the cluster was deleted years ago, this drops to informational. Atlas shows whether `roz0g` still exists.

---

## Medium

### F2. The Next.js image optimizer accepts images from any HTTPS host

- **Rule:** NEXT-SSRF-001 (outbound requests must be restricted)
- **Location:**
  - `apps/client/next.config.ts:24`
  - `apps/admin/next.config.ts:16`
- **Evidence:** `remotePatterns: [{ protocol: 'https', hostname: '**', port: '', pathname: '**' }]`
- **Impact:** `/_next/image?url=https://anything...` makes your server download, resize and cache any image on the internet. Anyone can use your servers as a free image proxy, burning CPU, bandwidth and cache disk (the cache lasts a day, `minimumCacheTTL: 86400`). It also widens your exposure to past and future Next.js image optimizer advisories.
- **What is actually needed:**
  - **Client:** remote images are only project covers and gallery images from your media storage (`project-visual.tsx:217`, `project-case-study.tsx:34`), whose host is `CDN_URL`.
  - **Admin:** uses `next/image` only for the bundled logo (`packages/ui/src/logo.tsx`), so it needs no remote hosts at all.
- **Fix:**
  - **Client:** build the single allowed host from `CDN_URL` with `requireEnv`, following the repo's no-defaults rule.
  - **Admin:** remove `remotePatterns`.

### F3. No Content Security Policy on the client or the admin app

- **Rules:** NEXT-CSP-001, REACT-CSP-001, NEXT-HEADERS-001
- **Location:**
  - `apps/client/next.config.ts:26-53`
  - `apps/admin/next.config.ts:18-27`

  Both header blocks set `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy`, but no `Content-Security-Policy`.

- **Impact:** CSP is the backstop if an XSS bug ever ships. It matters most in the **admin studio**: the Firebase SDK keeps the signed-in session (including the refresh token) in browser storage that page scripts can read. A single XSS there would hand over an editor or admin account.
- **Current XSS exposure is low.** The only raw HTML sinks are:
  - the constant theme script in `apps/client/app/layout.tsx`;
  - the JSON-LD block in `apps/client/src/components/json-ld.tsx`, which escapes `<`.

  There are no `innerHTML`, `eval`, markdown-to-HTML or `postMessage` handlers in either app.

- **Fix:** add a nonce-based CSP through Next's proxy, following the Next.js CSP guide.
  - **Admin first, since it's the bigger win:** `script-src 'self' 'nonce-…' 'strict-dynamic'`, plus `connect-src` limited to the API origin and Firebase endpoints.
  - **Client:** allow Google Analytics, Microsoft Clarity and reCAPTCHA (on `/contact`) explicitly.
  - Start with `Content-Security-Policy-Report-Only` to catch breakage, then enforce.

### F4. Rate limits and logged IPs depend on an edge proxy that the repo doesn't show

- **Rule:** EXPRESS-PROXY-001 (trust proxy must match the real proxy chain)
- **Location:**
  - `apps/client/app/api/contact/route.ts:31` and `apps/client/app/resume/download/route.ts:27` take the **last** `X-Forwarded-For` entry and pass it to the API.
  - `apps/server/src/bootstrap.ts:17` trusts the proxies listed in `TRUST_PROXY` (the example is `loopback, linklocal, uniquelocal`).
  - The deploy workflows publish each container straight onto a host port: `.github/workflows/deploy-client.yml:185`, `deploy-admin.yml:181`, `deploy-server.yml:186`.
- **Impact:** the contact form's limit of 5 messages a minute per IP, the global limit of 1000 requests a minute, and the IPs written to the audit log all rely on the last `X-Forwarded-For` entry being added by your own proxy. If visitors reach the containers directly, or through a proxy that passes their header along unchanged, they can set that value themselves and get past the per-IP limits.
- **Fix:** verify on the EC2 host that a reverse proxy or load balancer sits in front of all three ports and _overwrites_ `X-Forwarded-For` with the real client address. Make sure the production `TRUST_PROXY` (in the `ENV_FILE` secret) names only that proxy, never `true`. If nothing sits in front, bind the containers to `127.0.0.1` and add one.
- **False positive notes:** this is "not visible in app code; verify at runtime". The code is correct if the proxy behaves as assumed.

---

## Low

### F5. The API's relaxed CSP for its docs pages applies to every route

- **Rule:** EXPRESS-HEADERS-001
- **Location:** `apps/server/src/bootstrap.ts:44-46`. `scriptSrc` includes `'unsafe-inline'` and `'unsafe-eval'` for every API response.
- **Impact:** small. The API serves JSON, and the Swagger and Redoc pages that need the relaxation are already off in production (`main.ts`, the `settings.environment !== 'production'` branch).
- **Fix:** use a strict CSP by default and apply the relaxed policy only to the `/api/docs` routes, which exist only outside production.

### F6. Two dependency advisories, neither reachable at runtime

- **Rule:** EXPRESS-DEPS-001, REACT-SUPPLY-001
- **Evidence:** `pnpm audit --prod` reports 2 high, 1 moderate and 1 low advisory:

  | Package                      | Advisories         | Pulled in by                                                                       | Reachable?                                                                                           |
  | ---------------------------- | ------------------ | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
  | `serialize-javascript@6.0.2` | 1 high, 1 moderate | `apps/client` → `@ducanh2912/next-pwa` → `workbox-build` → `@rollup/plugin-terser` | Build time only. It serializes your own build config, never visitor input.                           |
  | `@grpc/grpc-js@1.9.16`       | 1 high, 1 low      | `apps/admin` → `firebase` → `@firebase/firestore`                                  | The advisories concern gRPC servers; the admin never uses Firestore, and browsers don't use grpc-js. |

- **Fix:** no urgent action. Pick these up with the next upgrade of `@ducanh2912/next-pwa` and `firebase`. I did not upgrade anything.

### F7. CORS allows credentials although the API authenticates with bearer tokens

- **Rule:** EXPRESS-CORS-001
- **Location:** `apps/server/src/bootstrap.ts:24-28` (`credentials: true`)
- **Evidence:** the origins are an explicit allowlist from `ORIGIN` (`configuration.ts:45-48`), so this is not exploitable today. The API never sets or reads cookies; auth is the `Authorization: Bearer` header.
- **Fix:** set `credentials: false` (or drop it) so a future cookie can't silently become cross-origin readable. Check first that nothing in the admin sends `credentials: 'include'`.

---

## What is already done well

These were checked and found to be sound:

- **Server-side auth by default:** `FirebaseAuthGuard` and `RolesGuard` are global (`apps/server/src/common/common.module.ts:17-18`), so every route needs a verified Firebase token unless it is marked `@Public()`. All public routes are reads, except the contact form and the resume download.
- **Least privilege:**
  - The role comes from the database row, never from token claims (`roles.guard.ts:40`).
  - Self sign-up gets `USER` (`user-account.service.ts:70`), which can only sign in, read its own profile and sign out. Every content and admin route needs `EDITOR` or `ADMIN`.
- **Sessions:** revocation is checked through Firebase _and_ the API's own session store, inactive accounts are refused, and token rejection reasons are hidden (`firebase-auth.guard.ts`).
- **No CSRF exposure:** auth is a bearer header, not a cookie.
- **Input validation:** the global `ValidationPipe` uses `whitelist` and `forbidNonWhitelisted`, and page size is capped at 100 (`pagination.dto.ts:21`).
- **No injection sinks:**
  - Prisma is used throughout; the only raw SQL is a constant `SELECT 1` health check.
  - There are no `child_process`, `eval`, file reads or user-driven redirects.
  - The two outbound `fetch` calls go to fixed or configured URLs.
- **Uploads:** presigned S3 uploads are signed for the exact type and size, SVG, HTML and scripts are rejected, and only server-issued storage keys are accepted.
- **Shared secrets:** the revalidate endpoint compares secrets in constant time and accepts only known cache tags (`apps/client/app/api/revalidate/route.ts`).
- **Errors and logs:** errors are generic in production (`describe-exception.ts:79-80`), and logs redact credentials.
- **Containers:** they run as a non-root user, and no image enables the Node inspector.
- **Repo hygiene:** `.env*` files are ignored, the browser only receives `NEXT_PUBLIC_*` values that are meant to be public, and neither app has server actions.
- **Headers:** Helmet runs on the API, and both web apps set clickjacking, `nosniff` and referrer headers.

---

## Fix status (23 Oct 2026)

| ID  | Status        | What changed                                                                                                                                                                                                                                                                                                            |
| --- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | **Needs you** | Secret scanning and push protection are already on. Still to do in Atlas: delete the `roz0g` database user or cluster, or change its password. Also worth considering: turn on the repository's "non-provider patterns", which catch generic database connection strings like this one.                                 |
| F2  | Fixed         | The client's image optimizer allows only the `CDN_URL` host, and the admin allows no remote hosts. A foreign host now gets `400 "url" parameter is not allowed`.                                                                                                                                                        |
| F3  | Fixed         | **Admin:** a per-request nonce policy (`apps/admin/proxy.ts`), with no `'unsafe-inline'` scripts. **Client:** an allowlist policy in `next.config.ts`, so pages stay prerendered. **Both:** Zod runs `jitless`. New e2e specs fail on any policy violation, and the admin spec was proven by a wrong-nonce control run. |
| F4  | **Needs you** | Check on the EC2 host that a reverse proxy sits in front of all three containers and overwrites `X-Forwarded-For`.                                                                                                                                                                                                      |
| F5  | Fixed         | API responses get `default-src 'none'`. Only `/api/docs`, which is mounted outside production only, keeps the relaxed policy. The `X-Powered-By` header is also off for CORS preflights.                                                                                                                                |
| F6  | Left as is    | Not reachable at runtime. Pick it up with the next `@ducanh2912/next-pwa` and `firebase` upgrades.                                                                                                                                                                                                                      |
| F7  | Fixed         | CORS no longer allows credentials.                                                                                                                                                                                                                                                                                      |

The CSP spec also caught a bug the first policy draft would have shipped: Google Analytics sends hits to `analytics.google.com`, `stats.g.doubleclick.net` and `www.google.com`. Those are now allowed, and analytics would otherwise have stopped silently.
