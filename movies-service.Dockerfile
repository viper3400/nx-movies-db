# syntax=docker.io/docker/dockerfile:1

FROM node:26-alpine AS base

# Install dependencies only when needed
FROM base AS deps
# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies based on the preferred package manager
COPY ./dist/apps/movies-service/package*.json ./
RUN npm ci
# Keep these CLI/runtime versions aligned with the workspace lockfile.
RUN npm install --no-save --package-lock=false prisma@7.10.1 dotenv@18.0.0
#COPY ./node_modules/.prisma ./node_modules/.prisma

# Production image, copy all the files and run next
FROM base AS runner
WORKDIR /app

ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION
ENV NODE_ENV=production
# Uncomment the following line in case you want to disable telemetry during runtime.
ENV NEXT_TELEMETRY_DISABLED=1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --chown=nextjs:nodejs ./dist/apps/movies-service .
COPY --chown=nextjs:nodejs ./libs/movies-prisma-lib/prisma.config.ts ./libs/movies-prisma-lib/prisma.config.ts
COPY --chown=nextjs:nodejs ./libs/movies-prisma-lib/prisma ./libs/movies-prisma-lib/prisma

USER nextjs

EXPOSE 7100

ENV PORT=7100

# server.js is created by next build from the standalone output
# https://nextjs.org/docs/pages/api-reference/config/next-config-js/output
ENV HOSTNAME="0.0.0.0"
CMD ["node", "main.js"]
