# Klasso API — multi-stage Docker build for a pnpm/turbo monorepo.
# Build context = repository root: `docker build -f apps/api/Dockerfile .`
#
# Targets:
#   runner (default) — production dependencies only. By default it migrates the
#                      database, then starts; on the server, compose.yml starts
#                      `node dist/main` alone because deploy.sh has already
#                      migrated.
#   tools            — full dependencies + scripts + seed, for one-off
#                      maintenance tasks: `docker build --target tools …`.
#
# Dependencies are installed from the manifests alone, before any source is
# copied: a code change reuses those layers, on the build machine and on the
# server, which then downloads only the few megabytes that changed.

FROM node:24-bookworm-slim AS base
# openssl is required by the Prisma query engine (debian-openssl-3.0.x).
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

# ---- manifests stage: what pnpm needs to resolve the workspace, no source ----
FROM base AS manifests
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY apps/mobile/package.json ./apps/mobile/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/ui-mobile/package.json ./packages/ui-mobile/
# The api's postinstall generates the Prisma client from the schema.
COPY apps/api/prisma/schema.prisma ./apps/api/prisma/

# ---- build stage: install the api workspace closure, build shared + api ----
FROM manifests AS build
# `api...` = the api plus the workspace packages it depends on. Leaves the web
# and mobile toolchains out of the image. `ecole-saas` = the root, whose React
# types are read by the libraries that declare none (see .npmrc).
RUN pnpm install --frozen-lockfile --filter "@ecole-saas/api..." --filter ecole-saas
COPY . .
RUN pnpm --filter @ecole-saas/shared build \
  && pnpm --filter @ecole-saas/api exec prisma generate \
  && pnpm --filter @ecole-saas/api build

# ---- tools stage: dev dependencies kept (tsx, ts-node), scripts and seed ----
# Used by deploy/bin/maintenance.sh for seed-demo, reset-super-admin, etc.
FROM build AS tools
ENV NODE_ENV=production
WORKDIR /repo/apps/api

# ---- prod-deps stage: production dependencies and the Prisma client ----
FROM manifests AS prod-deps
RUN pnpm install --frozen-lockfile --prod --filter "@ecole-saas/api..."

# ---- runtime stage: minimal layout, workspace symlinks preserved ----
FROM base AS runner
# CHECKPOINT_DISABLE: the Prisma CLI must not call home when it migrates.
ENV NODE_ENV=production \
    CHECKPOINT_DISABLE=1
# Workspace node_modules: the virtual store and everything publicly hoisted
# (incl. Prisma client + engine + CLI for migrate deploy)…
COPY --from=prod-deps /repo/node_modules ./node_modules
# …and the api's own node_modules: links into that store for the packages
# .npmrc keeps OUT of the public hoist (react, react-dom), which the e-mail
# templates import at boot.
COPY --from=prod-deps /repo/apps/api/node_modules ./apps/api/node_modules
# packages/shared is symlinked from node_modules → its dist must exist at the same path.
COPY packages/shared/package.json ./packages/shared/package.json
COPY --from=build /repo/packages/shared/dist ./packages/shared/dist
# api build output + prisma (schema + migrations, read by migrate deploy).
COPY apps/api/package.json ./apps/api/package.json
COPY apps/api/prisma ./apps/api/prisma
COPY apps/api/assets ./apps/api/assets
COPY --from=build /repo/apps/api/dist ./apps/api/dist
# Compared by deploy.sh with what is installed on the server.
COPY deploy ./deploy

WORKDIR /repo/apps/api
# Everything above belongs to root: the process can read it, not change it.
USER node
EXPOSE 4000
# PORT is honoured by main.ts; defaults to API_PORT / 4000. `exec` hands the
# stop signals to node.
CMD ["sh", "-c", "node_modules/.bin/prisma migrate deploy && exec node dist/main"]
