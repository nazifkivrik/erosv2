# Stage 1: deps
FROM node:20-alpine AS deps
RUN apk add --no-cache python3 make g++
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/database/package.json packages/database/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/typescript-config/package.json packages/typescript-config/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts && \
    cd /app/packages/database && npm rebuild better-sqlite3

# Stage 2: builder
FROM node:20-alpine AS builder
RUN corepack enable
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN mkdir -p apps/web/public
RUN pnpm build

# Stage 3: prod-deps
FROM node:20-alpine AS prod-deps
RUN apk add --no-cache python3 make g++
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/database/package.json packages/database/
COPY packages/shared-types/package.json packages/shared-types/
COPY packages/typescript-config/package.json packages/typescript-config/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --prod --ignore-scripts && \
    cd /app/packages/database && npm rebuild better-sqlite3 && \
    cd /app && npm install --no-save tsx

# Stage 4: runner
FROM node:20-alpine AS runner
RUN apk add --no-cache su-exec gcompat libstdc++
WORKDIR /app

ENV NODE_ENV=production
ENV PUID=1000
ENV PGID=1000
ENV DISABLE_EMBEDDING=1

# Copy entire node_modules from prod-deps (includes .pnpm store)
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=prod-deps /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=prod-deps /app/packages/database/node_modules ./packages/database/node_modules
COPY --from=prod-deps /app/packages/shared-types/node_modules ./packages/shared-types/node_modules
COPY --from=builder /app/apps/web/.next ./apps/web/.next
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/package.json ./apps/web/
COPY --from=builder /app/apps/web/next.config.ts ./apps/web/
COPY --from=builder /app/apps/server/src ./apps/server/src
COPY --from=builder /app/apps/server/package.json ./apps/server/
COPY --from=builder /app/apps/server/tsconfig.json ./apps/server/
COPY --from=builder /app/packages/database/drizzle ./packages/database/drizzle
COPY --from=builder /app/packages/database/src ./packages/database/src
COPY --from=builder /app/packages/database/package.json ./packages/database/
COPY --from=builder /app/packages/shared-types/src ./packages/shared-types/src
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/typescript-config ./packages/typescript-config
COPY package.json pnpm-workspace.yaml ./

# Create data directories (all mount points)
RUN mkdir -p /data /config /downloads /media

COPY <<'EOF' /entrypoint.sh
#!/bin/sh
PUID=${PUID:-1000}
PGID=${PGID:-1000}

# Resolve group: use existing group with target GID, or create eros group
EXISTING_GROUP=$(getent group "$PGID" | cut -d: -f1)
if [ -n "$EXISTING_GROUP" ]; then
    GROUP_NAME="$EXISTING_GROUP"
else
    addgroup -g "$PGID" eros
    GROUP_NAME="eros"
fi

# Resolve user: use existing user with target UID, or create eros user
EXISTING_USER=$(getent passwd "$PUID" | cut -d: -f1)
if [ -n "$EXISTING_USER" ]; then
    USER_NAME="$EXISTING_USER"
else
    adduser -D -u "$PUID" -G "$GROUP_NAME" -H eros
    USER_NAME="eros"
fi

# Set ownership on mount points only
chown -R "$USER_NAME":"$GROUP_NAME" /data /config /downloads /media

exec su-exec "$USER_NAME" "$@"
EOF
RUN chmod +x /entrypoint.sh
RUN mkdir -p apps/web/.next/cache/images && chmod -R 777 apps/web/.next/cache

EXPOSE 3000 3001
VOLUME ["/data", "/config", "/downloads", "/media"]

ENTRYPOINT ["/entrypoint.sh"]
CMD ["sh", "-c", "cd apps/server && npx tsx src/index.ts & cd apps/web && npx next start"]