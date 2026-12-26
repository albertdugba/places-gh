# One image for the API and the data loader (see docker-compose.yml).
FROM node:26-slim

# Change this value to rebuild every step below without the build cache.
ARG BUILD_CACHE_VERSION=1

# psql 17 to match the database, so it can read snapshots made by pg_dump 17.
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl postgresql-common \
  && /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y \
  && apt-get install -y --no-install-recommends postgresql-client-17 \
  && rm -rf /var/lib/apt/lists/*

ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
# Node 25+ no longer bundles corepack; it still pins pnpm to packageManager.
RUN npm install -g corepack@latest && corepack enable
WORKDIR /app

# Dependencies first, so code changes don't download them again.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm fetch

COPY . .
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  pnpm install --offline --frozen-lockfile --filter '!@placesgh/web'
RUN pnpm turbo run build --filter=@placesgh/api...

ENV NODE_ENV=production
EXPOSE 3000
CMD ["node", "apps/api/dist/index.js"]
