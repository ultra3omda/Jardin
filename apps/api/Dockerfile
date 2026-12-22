# Klasso API — multi-stage Docker build for a pnpm/turbo monorepo.
# Build context = repository root: `docker build -f apps/api/Dockerfile .`
#
# Targets:
#   runner (default) — production dependencies only. Runtime: `start:prod` runs
#                      `prisma migrate deploy && node dist/main`.
#   tools            — full dependencies + scripts + seed, for one-off
#                      maintenance tasks: `docker build --target tools …`.

FROM node:20-bookworm-slim AS base
# openssl is required by the Prisma query engine (debian-openssl-3.0.x).
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

# ---- build stage: install the api workspace closure, build shared + api ----
FROM base AS build
COPY . .
# `api...` = the api plus the workspace packages it depends on. Leaves the web
# and mobile toolchains out of the image.
RUN pnpm install --frozen-lockfile --filter "@ecole-saas/api..."
RUN pnpm --filter @ecole-saas/shared build \
  && pnpm --filter @ecole-saas/api exec prisma generate \
  && pnpm --filter @ecole-saas/api build

# ---- tools stage: dev dependencies kept (tsx, ts-node), scripts and seed ----
# Used by deploy/bin/maintenance.sh for seed-demo, reset-super-admin, etc.
FROM build AS tools
ENV NODE_ENV=production
WORKDIR /repo/apps/api

# ---- prod-deps stage: drop dev dependencies, regenerate the Prisma client ----
FROM build AS prod-deps
# Start from empty node_modules: a `--prod` install on top of the full one
# unlinks dev packages but leaves them on disk in the virtual store (turbo,
# swc, typescript… several hundred MB). Packages come back from pnpm's store,
# already filled by the build stage.
RUN rm -rf node_modules apps/*/node_modules packages/*/node_modules \
  && pnpm install --frozen-lockfile --prod --filter "@ecole-saas/api..." \
  && pnpm --filter @ecole-saas/api exec prisma generate

# ---- runtime stage: minimal layout, workspace symlinks preserved ----
FROM base AS runner
ENV NODE_ENV=production
# Workspace node_modules: the virtual store and everything publicly hoisted
# (incl. Prisma client + engine + CLI for migrate deploy)…
COPY --from=prod-deps /repo/node_modules ./node_modules
# …and the api's own node_modules: links into that store for the packages
# .npmrc keeps OUT of the public hoist (react, react-dom), which the e-mail
# templates import at boot.
COPY --from=prod-deps /repo/apps/api/node_modules ./apps/api/node_modules
COPY --from=prod-deps /repo/package.json /repo/pnpm-workspace.yaml /repo/pnpm-lock.yaml ./
# packages/shared is symlinked from node_modules → its dist must exist at the same path.
COPY --from=prod-deps /repo/packages/shared/package.json ./packages/shared/package.json
COPY --from=prod-deps /repo/packages/shared/dist ./packages/shared/dist
# api build output + prisma (schema + migrations needed for migrate deploy at boot).
COPY --from=prod-deps /repo/apps/api/package.json ./apps/api/package.json
COPY --from=prod-deps /repo/apps/api/dist ./apps/api/dist
COPY --from=prod-deps /repo/apps/api/prisma ./apps/api/prisma

WORKDIR /repo/apps/api
EXPOSE 4000
# PORT is honoured by main.ts; defaults to API_PORT / 4000.
CMD ["pnpm", "run", "start:prod"]
