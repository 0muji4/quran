# syntax=docker/dockerfile:1.7

FROM node:26-slim AS deps
WORKDIR /app
RUN npm install -g pnpm@12.18.0

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/bff/package.json ./apps/bff/
COPY apps/web/package.json ./apps/web/
COPY packages/shared-ts/package.json ./packages/shared-ts/
COPY packages/ui/package.json ./packages/ui/
COPY packages/ts-config/package.json ./packages/ts-config/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/go-pkg/package.json ./packages/go-pkg/

RUN pnpm install --frozen-lockfile

FROM deps AS builder
COPY packages ./packages
COPY apps/bff ./apps/bff
COPY schemas ./schemas

RUN pnpm --filter @quran-project/shared-ts build \
    && pnpm --filter @quran-project/bff build

# A flat node_modules without symlinks: distroless has no pnpm to resolve them.
RUN pnpm --filter @quran-project/bff deploy --prod /out

FROM gcr.io/distroless/nodejs26-debian13:nonroot
WORKDIR /app

COPY --from=builder --chown=nonroot:nonroot /out/node_modules ./node_modules
COPY --from=builder --chown=nonroot:nonroot /out/dist ./dist
COPY --from=builder --chown=nonroot:nonroot /out/package.json ./package.json
# The schema is at the repo root, outside what pnpm deploy copies.
COPY --from=builder --chown=nonroot:nonroot /app/schemas ./schemas

USER nonroot

ENV NODE_ENV=production
EXPOSE 4000

# Distroless has no shell, so node itself probes /healthz.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
    CMD ["/nodejs/bin/node", "-e", "require('http').get('http://127.0.0.1:4000/healthz',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"]

CMD ["dist/server/server.js"]
