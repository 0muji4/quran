# syntax=docker/dockerfile:1.7

FROM node:26-slim AS deps
WORKDIR /app
RUN npm install -g pnpm@12.18.0

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json ./apps/web/
COPY apps/bff/package.json ./apps/bff/
COPY packages/shared-ts/package.json ./packages/shared-ts/
COPY packages/ui/package.json ./packages/ui/
COPY packages/ts-config/package.json ./packages/ts-config/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/go-pkg/package.json ./packages/go-pkg/

RUN pnpm install --frozen-lockfile

FROM deps AS builder
ENV NEXT_TELEMETRY_DISABLED=1

# NEXT_PUBLIC_* values are inlined at `next build`, so they must be build
# args; a change needs a rebuild. Render passes a service's env vars as build
# args.
ARG NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID=""
ENV NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID=$NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID

COPY packages ./packages
COPY apps/web ./apps/web

# Shared packages first, so transpilePackages finds their built output.
RUN pnpm --filter @quran-project/shared-ts build \
    && pnpm --filter @quran-project/ui build \
    && pnpm --filter @quran-project/web build

FROM gcr.io/distroless/nodejs26-debian13:nonroot
WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# The standalone bundle leaves out .next/static.
COPY --from=builder --chown=nonroot:nonroot /app/apps/web/.next/standalone ./
COPY --from=builder --chown=nonroot:nonroot /app/apps/web/.next/static ./apps/web/.next/static

USER nonroot

EXPOSE 3000

# Distroless has no shell, so node itself probes /healthz.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["/nodejs/bin/node", "-e", "require('http').get('http://127.0.0.1:3000/healthz',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"]

CMD ["apps/web/server.js"]
