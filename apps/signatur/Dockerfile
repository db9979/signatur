# Signatur: statische Dateien, ausgeliefert von nginx. Bauen aus der Wurzel des Repositorys:
#   docker compose up -d --build
FROM node:22-alpine AS build
WORKDIR /src
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
COPY packages/signatur-core/package.json ./packages/signatur-core/package.json
COPY apps/signatur/package.json ./apps/signatur/package.json
RUN npm ci --no-audit --no-fund
COPY packages/signatur-core ./packages/signatur-core
COPY apps/signatur ./apps/signatur
RUN npm test && npm run build && node -p "require('./package.json').version" > apps/signatur/dist/version

FROM nginx:1.27-alpine
COPY apps/signatur/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /src/apps/signatur/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/healthz || exit 1
