# Signatur: ein Container mit Node 22 – liefert die Spieldateien und die Schnittstelle (Konto, Bestenliste, Admin).
# Bauen und starten aus der Wurzel des Repositorys:  docker compose up -d --build
# Basis-Image: Standard node:22-alpine; zum Festnageln auf einen Digest NODE_IMAGE=node:22-alpine@sha256:… in .env
# setzen (Digest ermitteln: docker buildx imagetools inspect node:22-alpine). Abhängigkeiten ohne Installationsskripte.
ARG NODE_IMAGE=node:22-alpine
FROM ${NODE_IMAGE} AS build
WORKDIR /src
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
COPY packages/signatur-core/package.json ./packages/signatur-core/package.json
COPY apps/signatur/package.json ./apps/signatur/package.json
COPY apps/server/package.json ./apps/server/package.json
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY packages/signatur-core ./packages/signatur-core
COPY apps/signatur ./apps/signatur
COPY apps/server ./apps/server
# Glossar-Prüfung der Tests (docs/GLOSSAR.md, scripts/glossar.ts)
COPY docs/GLOSSAR.md ./docs/GLOSSAR.md
COPY scripts/glossar.ts ./scripts/glossar.ts
RUN npm test && npm run build && node -p "require('./package.json').version" > apps/signatur/dist/version

# Nur die Laufzeit-Abhängigkeiten des Servers (nodemailer, web-push)
FROM ${NODE_IMAGE} AS deps
WORKDIR /src
COPY package.json package-lock.json ./
COPY packages/signatur-core/package.json ./packages/signatur-core/package.json
COPY apps/signatur/package.json ./apps/signatur/package.json
COPY apps/server/package.json ./apps/server/package.json
RUN npm ci --ignore-scripts --omit=dev --no-audit --no-fund -w @signatur/server --include-workspace-root=false

FROM ${NODE_IMAGE}
ENV NODE_ENV=production PORT=8081 DATA_DIR=/data STATIC_DIR=/app/public
WORKDIR /app
COPY package.json ./
COPY --from=deps /src/node_modules ./node_modules
COPY packages/signatur-core/package.json ./packages/signatur-core/package.json
COPY packages/signatur-core/src ./packages/signatur-core/src
COPY apps/server/package.json ./apps/server/package.json
COPY apps/server/src ./apps/server/src
COPY --from=build /src/apps/signatur/dist ./public
# Startet als root nur, um /data dem Benutzer node (uid 1000, wie der Pi-Benutzer) zu übergeben, und gibt die Rechte
# danach sofort ab (siehe src/main.ts).
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 8081
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8081/healthz || exit 1
CMD ["node", "--disable-warning=ExperimentalWarning", "apps/server/src/main.ts"]
