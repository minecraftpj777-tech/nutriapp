# Imagen del panel web + API + versión web de la app del cliente (en /app).

# 1) Compilación: necesita todas las dependencias (también las de Expo para exportar la app web)
# La imagen completa incluye python3, make y g++ para compilar better-sqlite3 si hace falta
FROM node:22-bookworm AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/core/package.json packages/core/package.json
RUN npm ci
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# 2) Solo las dependencias de producción del panel
FROM node:22-bookworm AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY packages/core/package.json packages/core/package.json
RUN npm ci --omit=dev -w web -w @nutriapp/core --include-workspace-root

# 3) Imagen final
FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 DATABASE_PATH=/data/nutriapp.db PORT=3000
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/package.json ./package.json
COPY --from=build /app/packages/core ./packages/core
COPY --from=build /app/apps/web/package.json /app/apps/web/next.config.ts ./apps/web/
COPY --from=build /app/apps/web/.next ./apps/web/.next
COPY --from=build /app/apps/web/public ./apps/web/public
COPY --from=build /app/apps/web/drizzle ./apps/web/drizzle
RUN mkdir -p /data && chown node:node /data
USER node
WORKDIR /app/apps/web
VOLUME ["/data"]
EXPOSE 3000
CMD ["node", "/app/node_modules/next/dist/bin/next", "start", "-p", "3000"]
