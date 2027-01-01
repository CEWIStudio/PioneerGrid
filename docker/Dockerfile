# syntax=docker/dockerfile:1.19
FROM node:24-alpine AS maps
WORKDIR /atlas
COPY tools/maps/package*.json tools/maps/
RUN npm ci --prefix tools/maps --no-audit --no-fund
COPY tools/maps/*.mjs tools/maps/
# A checkout may have no public/maps. Only copy expected tile paths to the image.
RUN --mount=type=bind,source=public,target=/local node tools/maps/bundle.mjs /local/maps
RUN --network=none node tools/maps/check.mjs

FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY --exclude=public/maps --exclude=tools . .
RUN npm run build
FROM node:24-alpine AS accounts
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && mkdir /data /keys /models && chown node:node /data /keys /models
COPY server/ ./server/
COPY src/network.ts src/junctions.ts src/model.ts src/freight.ts src/progress.ts src/game.json src/stacks.json src/milestones.json ./src/
USER node
CMD ["node","server/server.mjs"]
FROM nginx:alpine
COPY --from=maps /atlas/public/maps /opt/pioneergrid/maps
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
