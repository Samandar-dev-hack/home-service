FROM node:24-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/api/prisma apps/api/prisma
RUN pnpm install --frozen-lockfile
COPY apps apps
ARG VITE_SUPPORT_PHONE=
ARG VITE_SUPPORT_TELEGRAM=
ARG VITE_SUPPORT_EMAIL=
ENV VITE_SUPPORT_PHONE=$VITE_SUPPORT_PHONE
ENV VITE_SUPPORT_TELEGRAM=$VITE_SUPPORT_TELEGRAM
ENV VITE_SUPPORT_EMAIL=$VITE_SUPPORT_EMAIL
RUN pnpm --filter api build \
  && pnpm --filter api exec tsc -p tsconfig.seed.json \
  && pnpm --filter web build

FROM base AS api
ENV NODE_ENV=production
COPY --from=build /app /app
WORKDIR /app/apps/api
EXPOSE 4020
CMD ["sh", "-c", "pnpm exec prisma migrate deploy && node dist/main.js"]

FROM caddy:2.10-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/apps/web/dist /srv
