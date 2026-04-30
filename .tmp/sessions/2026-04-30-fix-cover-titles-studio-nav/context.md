# Task Context: Fix Cover Images, Title Cleaning, Studio Dropdown, Scene Back Navigation

Session ID: 2026-04-30-fix-cover-titles-studio-nav
Created: 2026-04-30
Status: in_progress

## Current Request
Fix 4 bugs:
1. Cover images not showing — TPDB enrichment uses `data.image` (original site URL with hotlink protection) instead of `data.poster` (TPDB CDN proxy that always works)
2. Title cleaning incomplete — performer aliases remain in some scene titles; dual approach needed: use metadata service title if enriched, otherwise apply regex cleaning
3. Studio filter should be a dropdown (Select), not buttons — doesn't scale with many studios
4. Scene detail back button hardcoded to `/search` — should use `router.back()` to navigate to wherever user came from

## Context Files (Standards to Follow)
- .opencode/context/project-intelligence/technical-domain.md
- AGENTS.md (project root)
- project-specs.md (project root)

## Reference Files (Source Material)

### Backend
- `packages/shared-types/src/external/index.ts` — TPDBSceneSchema (needs `poster` field added)
- `apps/server/src/services/metadata-enrichment-service.ts` — `applyTPDBMetadata()` line 428 uses `data.image`, needs `data.poster` priority
- `apps/server/src/adapters/tpdb-adapter.ts` — searchScenes/getScene return TPDBScene[]

### Frontend
- `apps/web/src/features/subscriptions/components/subscription-detail-view.tsx` — `cleanSceneTitle()` function + studio filter buttons
- `apps/web/src/features/scenes/components/scene-detail-view.tsx` — 3 hardcoded `/search` back links

### Database Schema
- `packages/database/src/schema/scenes.ts` — scenes table has `coverUrl`, `title`, `status`

## External Docs Fetched
None needed — all issues are internal.

## Components
1. **Cover Image Fix**: TPDBSceneSchema + enrichment service — add `poster` field, use it for coverUrl
2. **Title Cleaning Fix**: enrichment service (save clean title from metadata) + frontend (clean display title)
3. **Studio Dropdown**: subscription-detail-view.tsx — replace button group with shadcn Select
4. **Back Navigation**: scene-detail-view.tsx — replace hardcoded Link href with router.back()

## Constraints
- Backend layer rule: Routes → Controllers → Services → Repositories → DB (no layer skipped)
- No `any` type
- shadcn/ui new-york variant, dark mode default
- `<img>` tag for external cover URLs (NOT Next.js `Image`)
- No enums — use `as const` objects
- 2+ parameters → object destructuring

## Detailed Bug Analysis

### Bug 1: Cover Images Not Showing
**Root cause**: TPDB API returns both `image` (original source URL) and `poster` (TPDB CDN proxy URL). Our code uses `data.image` which points to original sites like:
- `contentsmall.mrluckylife.com` → HTTP 471 (hotlink protection)
- `ods.manyvids.com` → HTTP 404 (expired URL)
- `thumbs.fantasypov.yppcdn.com` → may work but unreliable

Meanwhile `data.poster` goes through `thumb.theporndb.net` (Cloudflare CDN) → always HTTP 200.

**Fix locations**:
- `packages/shared-types/src/external/index.ts` line 57: Add `poster: z.string().nullable().optional()` to TPDBSceneSchema
- `apps/server/src/services/metadata-enrichment-service.ts` line 428: Change to `coverUrl: data.poster ?? data.image ?? null`
- `apps/server/src/services/metadata-enrichment-service.ts` line 429: Change images to use poster: `images: data.poster ? [data.poster] : (data.image ? [data.image] : null)`
- `apps/server/src/services/metadata-enrichment-service.ts` line 452: `downloadPoster(data.poster ?? data.image ?? null, ...)`

### Bug 2: Title Cleaning (Dual Approach)
**Affected scenes**:
- ID 1: `[OnlyFans] JadeHubX Jade Harper Passionate Fuck...` → "JadeHubX" alias remains
- ID 6: `[OnlyFans] JadeHubX Jade Harper Green Lingerie Solo...` → "JadeHubX" alias remains
- ID 19: `OnlyFans 25 07 19 Jade Harper Aka Jade Hutchison XXX...` → "Aka Jade Hutchison" remains

**Dual approach**:
1. **Backend (enrichment)**: When metadata match is found, save the clean title from metadata provider to DB (TPDB `data.title`, StashDB `data.title`). The enrichment already does this for StashDB (`title: data.title ?? scene.title` at line 466) but NOT for TPDB.
2. **Frontend (display)**: `cleanSceneTitle()` should also remove alias patterns:
   - `\bAka\b\s+.+?(?=\s{2}|\s*$|\s+\d)` — remove "Aka [AliasName]" pattern
   - Site name prefixes like "OnlyFans 25 07 19" — date prefix pattern `\b(OnlyFans|ManyVids|Clips4Sale)\s+\d{2}\s+\d{2}\s+\d{2}\b`

**Fix locations**:
- `apps/server/src/services/metadata-enrichment-service.ts` line 425: Add `title: data.title ?? scene.title` to TPDB metadata update (like StashDB already does at line 466)
- `apps/web/src/features/subscriptions/components/subscription-detail-view.tsx` lines 62-85: Enhance `cleanSceneTitle()` with alias removal patterns

### Bug 3: Studio Filter → Dropdown
**Current**: Button group at lines 506-531 of subscription-detail-view.tsx
**Fix**: Replace with shadcn/ui Select component. Check what Select components are available in the project.

**Fix location**: `apps/web/src/features/subscriptions/components/subscription-detail-view.tsx` lines 502-535

### Bug 4: Scene Detail Back Button
**Current**: 3 hardcoded `<Link href="/search">` at lines 83, 96, 363
**Fix**: Use `useRouter()` from `next/navigation` and `router.back()` on click. Replace `<Link>` with `<Button onClick>`.

**Fix location**: `apps/web/src/features/scenes/components/scene-detail-view.tsx` lines 83, 96, 363

## Exit Criteria
- [ ] TPDB enrichment uses `poster` (CDN URL) for coverUrl, falls back to `image`
- [ ] TPDBSceneSchema has `poster` field
- [ ] `downloadPoster()` uses poster URL
- [ ] Enriched scenes get clean title from metadata provider
- [ ] Frontend `cleanSceneTitle()` removes alias patterns
- [ ] Studio filter is a Select dropdown
- [ ] Scene detail back buttons use `router.back()`
- [ ] TypeScript compiles without errors
