FROM node:24-alpine AS base
RUN npm install -g pnpm@11.10.0
WORKDIR /app

FROM base AS builder
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY packages/contracts/package.json ./packages/contracts/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/

RUN pnpm install --frozen-lockfile

COPY packages/contracts ./packages/contracts
COPY apps/web ./apps/web

RUN pnpm --filter @tara/contracts build
# Give Vite/Nuxt build headroom inside CI builders while runtime stays lean.
RUN NODE_OPTIONS="--max-old-space-size=4096" pnpm --filter web build

FROM node:24-alpine AS runner
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000
WORKDIR /app

COPY --from=builder --chown=node:node /app/apps/web/.output ./.output

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/admin/login >/dev/null || exit 1

CMD ["node", ".output/server/index.mjs"]
