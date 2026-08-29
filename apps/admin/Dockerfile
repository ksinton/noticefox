# NoticeFox web — static export served by Caddy.
FROM node:22-slim AS build
RUN corepack enable
WORKDIR /repo
COPY . .
ARG NEXT_PUBLIC_API_ORIGIN
ENV NEXT_PUBLIC_API_ORIGIN=$NEXT_PUBLIC_API_ORIGIN
RUN pnpm install --frozen-lockfile && pnpm --filter @noticefox/admin build
FROM caddy:2-alpine
COPY --from=build /repo/apps/admin/out /srv
CMD ["caddy", "file-server", "--root", "/srv", "--listen", ":80"]
