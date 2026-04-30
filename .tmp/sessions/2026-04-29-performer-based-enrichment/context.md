# Task Context: Performer-Based Metadata Enrichment

Session ID: 2026-04-29-performer-based-enrichment
Created: 2026-04-29
Status: in_progress

## Current Request

User wants metadata enrichment to use performer-based scene fetching instead of title search. Instead of searching TPDB/StashDB by cleaned torrent title (which has low match rate), fetch ALL scenes for the performer from metadata providers, then use the existing similarity service (settings-driven matching method: embedding/jaccard/text) to match the torrent group title against the performer's scene list.

This applies to both performer AND studio subscriptions — fetch their scenes from metadata providers and match against them.

## Context Files (Standards to Follow)

- `.opencode/context/project-intelligence/technical-domain.md` — Architecture, layer rules, TypeScript conventions
- `.opencode/context/project-intelligence/navigation.md` — File navigation
- `AGENTS.md` — Monorepo structure, backend layer rule, naming conventions
- `project-specs.md` — Full project specification

## Reference Files (Source Material)

### Adapters (need modification)
- `apps/server/src/adapters/tpdb-adapter.ts` — TPDB REST adapter. Current: `searchScenes()`, `getScene()`, `searchPerformers()`, `getPerformer()`. **Need to add:** `getPerformerScenes(identifier, page, perPage)` using `GET /performers/{identifier}/scenes`
- `apps/server/src/adapters/stashdb-adapter.ts` — StashDB GraphQL adapter. Current: `searchScenes()`, `searchPerformers()`, `getScene()`. **Need to add:** `getPerformerScenes(stashdbId)` using GraphQL `findPerformer(id) { scenes { id, title, date, ... } }`

### Services (need refactoring)
- `apps/server/src/services/metadata-enrichment-service.ts` — **Main refactoring target.** Current flow: `tryTPDB(title)` → `tryStashDB(title)` using searchScenes. New flow: fetch performer scenes → match with similarity service
- `apps/server/src/services/similarity-service.ts` — **Key resource:** `computeSimilarity(coreTitleA, coreTitleB, options)` with embedding/jaccard. `extractCoreTitle()` from torrent-title-parser for title cleaning
- `apps/server/src/services/matching-constants.ts` — `DEFAULT_EMBEDDING_THRESHOLD=0.55`, `DEFAULT_TEXT_THRESHOLD=0.40`
- `apps/server/src/services/subscription-search-orchestrator.ts` — Calls `enrichmentService.enrichScene(sceneId, group.normalizedTitle)` at line ~1005. Needs to also pass `subscriptionId` or performer/studio info so enrichment knows WHICH performer's scenes to fetch
- `apps/server/src/services/torrent-title-parser.ts` — `extractCoreTitle(title, performerNames)` for cleaning torrent titles before comparison

### Schema
- `packages/database/src/schema/performers.ts` — `externalIds: { tpdb?: string; stashdb?: string }`
- `packages/database/src/schema/studios.ts` — `externalIds: { tpdb?: string; stashdb?: string }`

### Shared Types
- `packages/shared-types/src/external/index.ts` — `TPDBSceneSchema`, `StashDBSceneSchema`, `TPDBPerformerSchema`, `StashDBPerformerSchema`

## External Docs Fetched

### TPDB REST API
- **Performer Scenes:** `GET /performers/{identifier}/scenes?page=1&per_page=100`
  - `identifier` = TPDB performer ID (stored in `performers.externalIds.tpdb`)
  - Response: `{ data: SceneResource[], meta: { total, per_page, current_page, last } }`
  - SceneResource has: `id`, `title`, `description`, `date`, `image`, `duration`, `performers[]`, `site`, `tags[]`
  - **CRITICAL:** Response format is SAME as `searchScenes` — `json.data` array. Existing `searchScenes()` already parses this.
  - Pagination: `meta.last` gives last page number; need to fetch all pages if many scenes
  - Auth: `Authorization: Bearer <apiKey>`

### StashDB GraphQL
- **Performer Scenes:** `findPerformer(id: "stashdb_id") { scenes { id, title, date, details, images { url }, performers { performer { id name } }, studio { id name } } }`
  - `scenes` returns `[Scene!]!` — flat array, NOT paginated
  - But if scene_count is large, could use `queryScenes(input: { performers: { value: ["id"], modifier: EQUALS }, page, per_page })` for pagination
  - Auth: `ApiKey: <apiKey>` header
  - Response fields map to existing `StashDBScene` type

## Components

1. **TPDB Adapter** — Add `getPerformerScenes(identifier, page?, perPage?)` method
2. **StashDB Adapter** — Add `getPerformerScenes(stashdbId)` method using `findPerformer` GraphQL
3. **MetadataEnrichmentService** — Refactor `enrichScene()`:
   - Accept `subscriptionId` (or performerId/studioId) as parameter
   - Look up performer/studio from DB → get `externalIds` (tpdb/stashdb IDs)
   - Fetch performer's scenes from each provider (with pagination for TPDB)
   - Use `computeSimilarity()` (from similarity-service) to match torrent group title against each provider scene title
   - Pick the best match above threshold
   - Apply metadata from best match
   - Fall back to title search if no performer external IDs exist
4. **SubscriptionSearchOrchestrator** — Pass `subscription` info (or just `performerId`/`studioId`) to `enrichScene()`

## Constraints

- Settings-driven matching: use `matching_method` setting (embedding/jaccard/text) via `settingsRepo`
- Use existing similarity thresholds from settings (`embedding_similarity_threshold`, `text_similarity_threshold`)
- Docker has `DISABLE_EMBEDDING=1` so jaccard will be the active method in production
- Performer `externalIds` may be null/undefined — need fallback to old title-search approach
- TPDB pagination: may need multiple pages if performer has many scenes
- StashDB `scenes` on performer is NOT paginated — could return hundreds of scenes
- Title cleaning: use `extractCoreTitle(title, performerNames)` for consistent comparison
- Same response format for TPDB performer scenes as search — reuse parsing logic

## Exit Criteria

- [ ] TPDB adapter has `getPerformerScenes(identifier, page, perPage)` method with pagination support
- [ ] StashDB adapter has `getPerformerScenes(stashdbId)` method using `findPerformer` GraphQL query
- [ ] MetadataEnrichmentService uses performer-based scene matching as primary strategy
- [ ] Matching uses settings-driven method (embedding/jaccard) via similarity-service
- [ ] Falls back to old title-search when performer has no external IDs
- [ ] SubscriptionSearchOrchestrator passes subscription/performer info to enrichScene
- [ ] Existing scene enrichment in torrent-monitor-job still works (may not have subscription context)
