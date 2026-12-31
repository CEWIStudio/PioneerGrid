FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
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
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
