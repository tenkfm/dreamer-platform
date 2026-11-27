# One image for the API, the worker and the migrations: RUN_WORKERS decides
# whether a container serves HTTP or consumes the queues; the migrate service
# runs `prisma migrate deploy` once and exits (docker-compose.prod.yml).

# ---------- build: everything the API needs to compile ----------
FROM node:26-bookworm-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app
# Manifests first: the dependency layer is rebuilt only when they change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/site/package.json apps/site/
COPY packages/shared/package.json packages/shared/
COPY apps/api/prisma apps/api/prisma
# The API and what it depends on only - the web app's toolchain stays out.
# No BuildKit cache mount: Railway's builder refuses one without its own
# per-service id prefix; the layer cache does the job.
RUN pnpm install --frozen-lockfile --filter @dreamer/api...
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm build:shared && pnpm --filter @dreamer/api build
# AdminJS's frontend, bundled here rather than at every start.
RUN cd apps/api && node scripts/bundle-admin.mjs
# Production dependencies only, then the Prisma client again (the reinstall drops it).
RUN rm -rf node_modules apps/api/node_modules packages/shared/node_modules \
  && pnpm install --frozen-lockfile --prod --filter @dreamer/api... \
  && pnpm --filter @dreamer/api exec prisma generate

# ---------- runtime ----------
FROM node:26-bookworm-slim AS runtime
# openssl for Prisma's engine; Chromium (with its fonts) renders the share card in the worker;
# ffmpeg (with libass) burns the dream videos.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates chromium fonts-liberation ffmpeg \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production \
    ADMIN_JS_SKIP_BUNDLE=true \
    CHROMIUM_PATH=/usr/bin/chromium \
    PORT=3100
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json /app/pnpm-workspace.yaml ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/packages/shared/package.json packages/shared/package.json
COPY --from=build --chown=node:node /app/packages/shared/dist packages/shared/dist
COPY --from=build --chown=node:node /app/packages/shared/node_modules packages/shared/node_modules
COPY --from=build --chown=node:node /app/apps/api/package.json apps/api/package.json
COPY --from=build --chown=node:node /app/apps/api/node_modules apps/api/node_modules
COPY --from=build --chown=node:node /app/apps/api/dist apps/api/dist
COPY --from=build --chown=node:node /app/apps/api/prisma apps/api/prisma
COPY --from=build --chown=node:node /app/apps/api/prompts apps/api/prompts
COPY --from=build --chown=node:node /app/apps/api/kb apps/api/kb
COPY --from=build --chown=node:node /app/apps/api/assets apps/api/assets
COPY --from=build --chown=node:node /app/apps/api/.adminjs apps/api/.adminjs
WORKDIR /app/apps/api
USER node
EXPOSE 3100
# The API's liveness (the worker has no HTTP; compose checks it differently).
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3100)+'/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# The role comes from SERVICE_ROLE (src/start.ts); compose names its commands itself.
CMD ["node", "dist/start.js"]
