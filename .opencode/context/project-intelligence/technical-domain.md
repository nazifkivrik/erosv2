<!-- Context: project-intelligence/technical | Priority: critical | Version: 1.0 | Updated: 2026-04-19 -->

# Technical Domain

**Purpose**: Tech stack, architecture, and development patterns for Eros v2.
**Last Updated**: 2026-04-19

## Quick Reference

**Monorepo**: pnpm + Turborepo (4 packages)
**Backend rule**: Routes → Controllers → Services → Repositories → DB (no layer skipped)
**Frontend rule**: Pages = thin Server Component shells. Logic in Client Component feature views.
**Core domain**: Find torrent → add to client → enrich metadata → organize files

---

## Primary Stack

| Layer | Technology | Version | Rationale |
|-------|-----------|---------|-----------|
| Frontend | Next.js + React | 16 / 19 | App Router, Server Components |
| Backend | Fastify | 5 | Zod type provider, fast |
| Language | TypeScript | strict | No enums, no `any` |
| Database | SQLite (better-sqlite3) | WAL mode, FK on | Self-hosted, zero config |
| ORM | Drizzle ORM | - | Type-safe queries |
| Styling | Tailwind + shadcn/ui (new-york) | dark mode default | CSS variable tokens |
| Monorepo | pnpm + Turborepo | - | |
| Validation | Zod (shared via `@repo/shared-types`) | - | Same schemas FE + BE |
| DI (backend) | Awilix | - | Constructor injection |
| Auth | @fastify/session + @fastify/cookie | - | Session-based, bcryptjs |
| Jobs | node-cron | - | Background scheduling |
| Logging | Pino + pino-pretty | - | Structured |

## Package Map

```
apps/web            → Next.js 16, port 3000, proxies /api/* → backend:3001
apps/server         → Fastify 5, port 3001
packages/database   → Drizzle schema + migrations + createDatabase factory
packages/shared-types → Zod schemas shared by frontend and backend
packages/typescript-config → shared tsconfig
```

## Code Patterns

### Backend Endpoint (Route → Controller → Service → Repository)

```typescript
// Route: apps/server/src/routes/scenes.ts
import { z } from 'zod'
import type { FastifyPluginCallback } from 'fastify'

export const sceneRoutes: FastifyPluginCallback = (app, _opts, done) => {
  app.get('/api/scenes', {
    schema: {
      querystring: z.object({
        page: z.coerce.number().default(1),
        limit: z.coerce.number().default(20),
      }),
    },
  }, async (request, reply) => {
    const result = await request.diScope.sceneController.list(request)
    return reply.send(result)
  })
  done()
}
```

### Frontend Page + Feature View

```tsx
// Page: apps/web/app/scenes/page.tsx (thin shell)
import { ScenesView } from '@/features/scenes/components/ScenesView'
export default function ScenesPage() {
  return <ScenesView />
}

// Feature View: apps/web/features/scenes/components/ScenesView.tsx
'use client'
import { useQuery } from '@tanstack/react-query'

export function ScenesView(): JSX.Element {
  const { data, isLoading } = useQuery({
    queryKey: ['scenes'],
    queryFn: () => fetch('/api/scenes').then(r => r.json()),
  })
  // render logic here
}
```

## Naming Conventions

| Type | Convention | Example |
|------|-----------|---------|
| Non-component files | kebab-case | `user-service.ts` |
| React components | PascalCase | `UserProfile.tsx` |
| Functions | camelCase | `getUserProfile()` |
| DB tables/columns | snake_case | `user_profiles` |
| Types | No `I` prefix | `User`, not `IUser` |
| Union types | `as const` objects | `const Role = { Admin: 'admin' } as const` |
| Cross-package imports | workspace name | `@repo/database`, `@repo/shared-types` |
| Local imports | `@/` alias | `@/features/scenes/...` |

## Code Standards

1. No enums — `as const` objects + type inference
2. No `any` — `unknown` + type guards
3. Exported functions require return type annotation
4. 2+ parameters → object destructuring
5. Backend layers never skipped: Route → Controller → Service → Repository → DB
6. Pages are thin routing shells; logic in feature views
7. DB access only through Drizzle ORM (never raw SQL)
8. Zod validation shared via `@repo/shared-types`
9. DI via Awilix constructor injection
10. Filters/pagination state live in URL params

## Security

- Session-based auth (`@fastify/session` + `@fastify/cookie`), bcryptjs hashing
- Zod validation on all inputs (shared schemas FE + BE)
- Drizzle ORM parameterized queries (no SQL injection)
- Same-site cookies for CSRF
- Configurable per-endpoint rate limiting
- Middleware gate: setup check → auth check on every page

## 📂 Codebase References

**Specs (source of truth)**: `project-specs.md` — full domain model, page routes, job schedules
**Agent notes**: `AGENTS.md` — compact conventions summary
**Implementation** (when code exists):
- `apps/web/app/` — Next.js pages
- `apps/web/features/` — Client Component feature views
- `apps/server/src/routes/` — Fastify route definitions
- `apps/server/src/controllers/` — request/response handling
- `apps/server/src/services/` — business logic
- `apps/server/src/repositories/` — Drizzle data access
- `packages/database/src/schema/` — Drizzle table definitions
- `packages/shared-types/src/` — Zod schemas

## Related Files

- `AGENTS.md` — compact agent instruction file
- `project-specs.md` — full project specification
