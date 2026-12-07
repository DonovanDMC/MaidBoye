FROM oven/bun:1.4.4-alpine

ENV TZ=America/Chicago
ENV NODE_ENV=production
ENV MAIDBOYE_DATA_DIR=/data
ENV MAIDBOYE_API_LISTENER=0.0.0.0

WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile --production --ignore-scripts
COPY --chown=bun:bun . .
# shown in /info. last, so a new commit doesn't throw away the cached layers above
ARG GIT_COMMIT=unknown
ENV GIT_COMMIT=$GIT_COMMIT
# owned by bun, so a new volume mounted here is too
RUN mkdir -p /data && chown bun:bun /data
USER bun
CMD ["bun", "run", "src/index.ts"]
