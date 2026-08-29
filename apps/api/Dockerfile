# NoticeFox API — Railway deploys this via railway.json in this directory.
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
RUN pnpm install --frozen-lockfile && pnpm --filter @noticefox/api build
FROM node:22-slim
WORKDIR /repo
COPY --from=build /repo .
ENV NODE_ENV=production
CMD ["node", "apps/api/dist/server.js"]
