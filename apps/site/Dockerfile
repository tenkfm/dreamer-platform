# The marketing site (dreamerapp.io): Astro builds plain HTML, Caddy serves it.
# Built from the repository root (Railway service "site", RAILWAY_DOCKERFILE_PATH=apps/site/Dockerfile).

FROM node:22-bookworm-slim AS build
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=true
RUN corepack enable
WORKDIR /app
# pnpm wants every workspace manifest; only the site's dependencies are installed.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/site/package.json apps/site/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter @dreamer/site...
COPY apps/site apps/site
RUN pnpm --filter @dreamer/site build

FROM caddy:2.10-alpine
COPY apps/site/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/site/dist /srv
