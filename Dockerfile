# One image for the API and the worker (RUN_WORKERS decides which one a
# container is). Hardened and extended for production in BE-12.
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
# openssl: Prisma's query engine links against it.
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @dreamer/api exec prisma generate
RUN pnpm build:shared
RUN pnpm --filter @dreamer/api build

FROM base AS api
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
WORKDIR /app/apps/api
USER node
EXPOSE 3100
CMD ["node", "dist/main.js"]
