# Klasso web — Next.js `standalone` image for a pnpm/turbo monorepo.
# Build context = repository root: `docker build -f apps/web/Dockerfile .`
#
# NEXT_PUBLIC_* values (and everything the middleware reads) are inlined at
# build time, so each environment gets its own image. None of them is secret.
#
# Dependencies are installed from the manifests alone, before any source is
# copied, so that a code change does not reinstall them.

FROM node:24-bookworm-slim AS base
RUN corepack enable && corepack prepare pnpm@9.12.0 --activate
WORKDIR /repo

# ---- build stage: install the web workspace closure, build shared + web ----
FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json ./apps/api/
COPY apps/mobile/package.json ./apps/mobile/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/ui-mobile/package.json ./packages/ui-mobile/
# `web...` = the web app plus the workspace packages it depends on. Skips the
# mobile toolchain (and its React 19 types) entirely. `ecole-saas` = the root,
# whose React types are read by the libraries that declare none (see .npmrc).
RUN pnpm install --frozen-lockfile --filter "@ecole-saas/web..." --filter ecole-saas
COPY . .

ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_WEB_URL
ARG NEXT_PUBLIC_MOBILE_WEB_URL
ARG NEXT_PUBLIC_BASE_DOMAIN
ARG NEXT_PUBLIC_ENABLE_SUBDOMAIN
ARG NEXT_PUBLIC_SENTRY_DSN_WEB
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY
# The commit the image is built from, told to Sentry by the browser.
ARG NEXT_PUBLIC_RELEASE
# Read by the middleware, which bundles its environment at build time.
ARG ENABLE_SUBDOMAIN_RESOLVER
# 1 = real HTTPS origin: emit HSTS + upgrade-insecure-requests (security-headers.mjs).
ARG HTTPS_DEPLOYMENT

ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_WEB_URL=$NEXT_PUBLIC_WEB_URL \
    NEXT_PUBLIC_MOBILE_WEB_URL=$NEXT_PUBLIC_MOBILE_WEB_URL \
    NEXT_PUBLIC_BASE_DOMAIN=$NEXT_PUBLIC_BASE_DOMAIN \
    NEXT_PUBLIC_ENABLE_SUBDOMAIN=$NEXT_PUBLIC_ENABLE_SUBDOMAIN \
    NEXT_PUBLIC_SENTRY_DSN_WEB=$NEXT_PUBLIC_SENTRY_DSN_WEB \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_RELEASE=$NEXT_PUBLIC_RELEASE \
    ENABLE_SUBDOMAIN_RESOLVER=$ENABLE_SUBDOMAIN_RESOLVER \
    HTTPS_DEPLOYMENT=$HTTPS_DEPLOYMENT \
    NEXT_TELEMETRY_DISABLED=1

RUN pnpm --filter @ecole-saas/shared build \
  && pnpm --filter @ecole-saas/web build

# ---- runtime stage: only the traced standalone server and static assets ----
FROM node:24-bookworm-slim AS runner
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs --no-create-home nextjs

# The standalone tree mirrors the monorepo layout (tracing root = repo root),
# so the server entry point is apps/web/server.js.
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/.next/standalone ./
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=nextjs:nodejs /repo/apps/web/public ./apps/web/public

USER nextjs
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
