# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Catchbook
#
# Built for a Raspberry Pi: a Debian (glibc) base rather than Alpine, because
# both native dependencies — sharp and better-sqlite3 — publish linux/arm64
# prebuilt binaries for glibc, so `docker compose up` on a Pi installs them
# rather than compiling them for twenty minutes. The build toolchain is present
# in the dependency stage anyway, so an architecture without a prebuild still
# succeeds; it just takes longer.
#
# The image is deliberately a plain production install rather than a traced
# `output: standalone` bundle. It is larger, but `prisma migrate deploy` and the
# seed script run inside the same container at start-up, and those need the
# Prisma CLI present — which file tracing does not reliably provide.
# ---------------------------------------------------------------------------

ARG NODE_VERSION=22-bookworm-slim

# --- Dependencies ----------------------------------------------------------
FROM node:${NODE_VERSION} AS deps
WORKDIR /app

# Toolchain for building native modules when no prebuilt binary matches.
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

# --- Build -----------------------------------------------------------------
FROM deps AS builder
WORKDIR /app

COPY . .

# The build only needs the schema to generate a client; it never opens this file.
ENV DATABASE_URL="file:/tmp/build.db"
ENV NEXT_TELEMETRY_DISABLED=1

RUN npx prisma generate \
 && npm run build

# --- Production dependencies ----------------------------------------------
FROM deps AS prod-deps
WORKDIR /app
RUN npm ci --omit=dev

# --- Runtime ---------------------------------------------------------------
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# `curl` is only here so the container can report its own health.
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/src/generated ./src/generated
COPY package.json next.config.mjs prisma7.config.ts ./
COPY prisma ./prisma
COPY docker-entrypoint.sh ./

# `node` is an unprivileged user that already exists in the base image. The data
# directory is created here so a named volume inherits the right ownership.
RUN mkdir -p /app/data/uploads \
 && chown -R node:node /app/data \
 && chmod +x /app/docker-entrypoint.sh

USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT}/api/health || exit 1

ENTRYPOINT ["/app/docker-entrypoint.sh"]
CMD ["npm", "run", "start"]
