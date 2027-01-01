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
- A database that Prisma 7 migrated must be signed once with `prisma db sign` before `db:migrate:deploy` runs against it.

## Agent skills

- [prisma](~/.agents/skills/prisma/): Prisma ORM type safe database queries and schema design
- [prisma-patterns](~/.agents/skills/prisma-patterns/): Prisma ORM transactions, pagination, and migration safety
- [postgresql-best-practices](~/.agents/skills/postgresql-best-practices/): PostgreSQL schema design and query optimization
- [database-migrations](~/.agents/skills/database-migrations/): Database migration practices and zero downtime deployments

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
