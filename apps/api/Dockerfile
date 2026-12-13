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
COPY apps/api ./apps/api

RUN pnpm --filter @tara/contracts build
# Prisma 7 reads env('DATABASE_URL') in prisma.config.ts during generate; provide a placeholder URL at build time.
RUN DATABASE_URL="postgresql://postgres:postgres@localhost:5432/tara_build" \
    pnpm --filter api exec prisma generate
RUN pnpm --filter api build
RUN pnpm --filter api deploy --prod --legacy /prod/api

FROM node:24-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app

# Install tsx globally so `tsx prisma/seed.ts` can initialize the OWNER account on fresh production DBs.
RUN npm install -g tsx@4.23.15

COPY --from=builder --chown=node:node /prod/api/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/apps/api/dist ./dist
COPY --from=builder --chown=node:node /app/apps/api/prisma ./prisma
COPY --from=builder --chown=node:node /app/apps/api/prisma.config.ts ./prisma.config.ts
COPY --from=builder --chown=node:node /app/apps/api/package.json ./package.json
COPY --from=builder --chown=node:node /app/apps/api/src ./src

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=25s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/health >/dev/null || exit 1

CMD ["node", "dist/index.js"]
