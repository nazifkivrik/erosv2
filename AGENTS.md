# Eros v2 — Agent Notes

Pre-implementation. `project-specs.md` is the sole source of truth until code exists.

## Monorepo Structure

pnpm + Turborepo. Four packages:

- `apps/web` — Next.js 15 + React 19, App Router, port 3000
- `apps/server` — Fastify 5, port 3001
- `packages/database` — Drizzle ORM schema + migrations + `createDatabase` factory
- `packages/shared-types` — Zod schemas shared by frontend and backend
- `packages/typescript-config` — shared tsconfig

Frontend proxies `/api/*` to backend via Next.js rewrites.

## Backend Layer Rule (mandatory)

```
Routes → Controllers → Services → Repositories → Database (SQLite / better-sqlite3)
```

No layer may be skipped. A route must not call a repository directly.

## Frontend Page Rule

Pages are thin routing shells (Server Components). All logic lives in feature views (Client Components). Data fetching uses TanStack Query hooks. Filters and pagination state live in URL params.

## TypeScript Conventions

| Rule | Detail |
|------|--------|
| No enums | Use `as const` objects + type inference |
| No `any` | Use `unknown` + type guards |
| No `I` prefix | `User`, not `IUser` |
| Exported functions | Return type annotation required |
| 2+ parameters | Object destructuring |
| Cross-package imports | Use workspace package names: `@repo/database`, `@repo/shared-types` |
| Local imports | Use `@/` alias |
| File naming | kebab-case (`user-service.ts`), PascalCase for React components (`UserProfile.tsx`) |

## Key Tech Choices

- **DB:** SQLite, WAL mode, foreign keys on, accessed only through Drizzle ORM
- **Auth:** Session-based (`@fastify/session` + `@fastify/cookie`), password hashing via `bcryptjs`
- **Validation:** Zod — same schemas shared via `@repo/shared-types`
- **DI:** Awilix (constructor injection)
- **Jobs:** `node-cron` for background scheduling
- **Styling:** Tailwind + shadcn/ui (new-york variant), dark mode default, CSS variable tokens
- **Logging:** Pino + pino-pretty

## Domain Glossary

- **Subscription** — always tied to a Performer or Studio (never a single Scene)
- **TorrentGroup** — clustered results from indexers; must reach a configurable minimum member count to become a Scene
- **Scene** — created after a torrent is added to the client; metadata enrichment (TPDB/StashDB) runs after, not before
- **Core flow:** Find torrent → add to client → enrich metadata → organize files
- **Discovery** — manual search page; separate from the subscription automation path

## Docker

Multi-stage build: deps → builder → prod-deps → runner. Container starts as root, sets PUID/PGID, then drops to `eros` user.
