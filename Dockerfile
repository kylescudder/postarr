ARG BUN_IMAGE=oven/bun:1.4.4@sha256:1d22548f177f4ff38e0c15baa3c2c46c6c2060ba2d1bc573bb4720b407548f1d
FROM ${BUN_IMAGE} AS build
WORKDIR /app
ENV HUSKY=0
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
RUN bun run typecheck && bun run build

FROM ${BUN_IMAGE}
WORKDIR /app
ENV HUSKY=0 NODE_ENV=production POSTARR_TUNNEL=1 POSTARR_DIR=/data
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production --ignore-scripts
COPY --from=build /app/dist ./dist
COPY --from=build /app/server ./server
# Owner-only migrations run from this image as a one-shot before the app starts.
COPY --from=build /app/drizzle ./drizzle
COPY --from=build /app/src/server/env.ts ./src/server/env.ts
USER 501:20
EXPOSE 3228
ARG POSTARR_REVISION=development
ENV POSTARR_REVISION=$POSTARR_REVISION
LABEL org.opencontainers.image.source="https://github.com/kylescudder/postarr"
LABEL org.opencontainers.image.revision=$POSTARR_REVISION
CMD ["bun","server/production.ts"]
