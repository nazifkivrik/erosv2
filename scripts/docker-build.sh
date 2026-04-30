#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# Eros v2 - Docker Build Script
# =============================================================================
# Uses BuildKit cache mounts so pnpm store is cached across builds.
# Skips dep install entirely when lockfile + package.json files haven't changed.
#
# Usage:
#   ./scripts/docker-build.sh              # Build with cache
#   ./scripts/docker-build.sh --no-cache   # Force full rebuild
#   ./scripts/docker-build.sh --push       # Build and push image
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
IMAGE_NAME="${DOCKER_IMAGE:-eros}"
IMAGE_TAG="${DOCKER_TAG:-latest}"
CACHE_DIR="$PROJECT_DIR/.docker-cache"
DEPS_HASH_FILE="$CACHE_DIR/deps-hash"
BUILDKIT_CACHE=1

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

log()  { echo -e "${CYAN}[eros]${NC} $*"; }
ok()   { echo -e "${GREEN}[eros]${NC} $*"; }
warn() { echo -e "${YELLOW}[eros]${NC} $*"; }
err()  { echo -e "${RED}[eros]${NC} $*" >&2; }

# ── Parse args ──────────────────────────────────────────────────────────────
NO_CACHE=0
PUSH=0
for arg in "$@"; do
  case "$arg" in
    --no-cache)  NO_CACHE=1 ;;
    --push)      PUSH=1 ;;
    --help|-h)
      echo "Usage: $0 [--no-cache] [--push]"
      echo ""
      echo "  --no-cache   Force full rebuild, ignore all caches"
      echo "  --push       Push image to registry after build"
      exit 0
      ;;
    *)
      err "Unknown argument: $arg"
      exit 1
      ;;
  esac
done

cd "$PROJECT_DIR"

# ── Ensure BuildKit ─────────────────────────────────────────────────────────
export DOCKER_BUILDKIT=1
if ! docker buildx version &>/dev/null; then
  warn "buildx not found, falling back to legacy builder (cache mounts won't work)"
  BUILDKIT_CACHE=0
fi

# ── Compute dependency hash ─────────────────────────────────────────────────
compute_deps_hash() {
  # Hash all files that affect dependency resolution
  cat \
    pnpm-lock.yaml \
    package.json \
    apps/web/package.json \
    apps/server/package.json \
    packages/database/package.json \
    packages/shared-types/package.json \
    packages/typescript-config/package.json \
    2>/dev/null | sha256sum | cut -d' ' -f1
}

mkdir -p "$CACHE_DIR"
CURRENT_HASH="$(compute_deps_hash)"
STORED_HASH=""
if [[ -f "$DEPS_HASH_FILE" ]]; then
  STORED_HASH="$(cat "$DEPS_HASH_FILE")"
fi

# ── Build args ──────────────────────────────────────────────────────────────
BUILD_ARGS=()

if [[ $NO_CACHE -eq 1 ]]; then
  BUILD_ARGS+=(--no-cache)
  warn "Full rebuild requested (--no-cache)"
elif [[ "$CURRENT_HASH" == "$STORED_HASH" ]]; then
  # Dependencies unchanged — build with cached layers
  ok "Dependencies unchanged since last build (hash: ${CURRENT_HASH:0:12}...)"
  log "Docker layer cache + BuildKit cache mount will skip pnpm install"
else
  warn "Dependencies changed (old: ${STORED_HASH:0:12}... new: ${CURRENT_HASH:0:12}...)"
  log "pnpm install will run, but BuildKit cache mount avoids re-downloading packages"
fi

# ── Build image ─────────────────────────────────────────────────────────────
FULL_IMAGE="$IMAGE_NAME:$IMAGE_TAG"
log "Building image: $FULL_IMAGE"

docker build \
  "${BUILD_ARGS[@]}" \
  -t "$FULL_IMAGE" \
  -f Dockerfile \
  .

# ── Save deps hash on success ───────────────────────────────────────────────
echo "$CURRENT_HASH" > "$DEPS_HASH_FILE"
ok "Dependency hash saved to $DEPS_HASH_FILE"

# ── Push if requested ───────────────────────────────────────────────────────
if [[ $PUSH -eq 1 ]]; then
  log "Pushing $FULL_IMAGE ..."
  docker push "$FULL_IMAGE"
  ok "Pushed $FULL_IMAGE"
fi

ok "Build complete: $FULL_IMAGE"
