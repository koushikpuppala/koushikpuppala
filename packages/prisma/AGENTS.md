# Prisma Package

## Overview

Database integration package. It manages the PostgreSQL database schema, migrations, seed scripts, and the Prisma 8 client, contract and enum values.

## Key files

| File                                   | Owns                                                     |
| -------------------------------------- | -------------------------------------------------------- |
| packages/prisma/prisma/schema.prisma   | Datasource settings; the models live in `schema/`        |
| packages/prisma/prisma/schema/*.prisma | Domain-separated Prisma models and relations             |
| packages/prisma/src/client.ts          | Package entry: the client helpers and the enum values    |
| packages/prisma/src/orm.ts             | `contract`, `openDatabase` and the query helpers         |
| packages/prisma/src/enums.ts           | Generated enum values (`db:contract`), never hand edited |
| packages/prisma/src/seed.ts            | Seed entry: reads env, runs the seed in one transaction  |
| packages/prisma/src/seed/              | Seed data (`content.ts`) and upsert steps (`steps.ts`)   |
| packages/prisma/prisma/migrations/     | Prisma 7 SQL history, kept for the record                |
| packages/prisma/migrations/            | Prisma 8 migrations, refs and contract snapshots         |

## Commands

```bash
# Emit the Prisma 8 contract after a schema change
pnpm --filter @repo/prisma db:contract

# Plan the migration for that change
pnpm --filter @repo/prisma db:migrate:plan -- --name <change>

# Apply migrations (local, CI and production)
pnpm --filter @repo/prisma db:migrate:deploy
```

## Conventions

- PostgreSQL is the persistent source of truth.
- Never rewrite historical migrations; use additive migrations for schema changes.
- Never reset or drop production databases.
- Use Prisma as the default database abstraction; use parameterized raw SQL only when required.
- Keep Prisma transactions focused on operations that must succeed or fail together.

## Gotchas

- Always inspect existing consumers before renaming columns or changing relation models.
- `db:contract` rewrites `src/enums.ts` unformatted; run Prettier on it before committing.
- A database that Prisma 7 migrated must be signed once with `prisma db sign` before `db:migrate:deploy` runs against it. Without the signature Prisma 8 runs the baseline, which fails on objects that already exist (`type "AclRuleAction" already exists`), and the new server container never becomes healthy.
- `db sign` verifies the live schema against the contract and refuses to sign on any difference (`MIGRATION.SIGN_SPACES_NOT_SIGNED`). First apply every pending Prisma 7 migration in `prisma/migrations/`, in order and in one transaction (`psql --single-transaction -v ON_ERROR_STOP=1`). `--force` does not bypass a schema mismatch.
- Run it once per database from the server image, since the host has no checkout: `docker run --rm --network <network> -v <app.env>:/app/packages/prisma/.env:ro -w /app/packages/prisma --entrypoint ./node_modules/.bin/prisma <image> db sign --no-advance-ref`. The image has the CLI, the contract and the Prisma 7 SQL. Take a backup first, and strip Prisma's `?schema=` parameter from `DATABASE_URL` before handing it to `psql`.
- A Prisma 7 migration that renames enum labels breaks the release still serving traffic. Apply it right before the new slot starts, and deploy straight after.

## Agent skills

- [prisma](~/.agents/skills/prisma/): Prisma ORM type safe database queries and schema design
- [prisma-patterns](~/.agents/skills/prisma-patterns/): Prisma ORM transactions, pagination, and migration safety
- [postgresql-best-practices](~/.agents/skills/postgresql-best-practices/): PostgreSQL schema design and query optimization
- [database-migrations](~/.agents/skills/database-migrations/): Database migration practices and zero downtime deployments

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
