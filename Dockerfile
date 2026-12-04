# Imagem Debian slim, nao Alpine, de proposito: o argon2 publica binario
# pronto so para glibc. Em musl o npm cairia para compilar do zero, o que
# exigiria toolchain de build dentro da imagem.

# ---------- 1. compila o frontend ----------
FROM node:22-bookworm-slim AS web

WORKDIR /app/web

COPY web/package.json web/package-lock.json ./
RUN npm ci

COPY web/ ./
RUN npm run build

# ---------- 2. dependencias do servidor, sem as de desenvolvimento ----------
FROM node:22-bookworm-slim AS deps

WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
# --omit=dev tira o pino-pretty; as optionalDependencies do sharp ficam.
RUN npm ci --omit=dev && npm cache clean --force

# ---------- 3. imagem final ----------
FROM node:22-bookworm-slim

ENV NODE_ENV=production \
    DATA_DIR=/app/data \
    PORT=3000 \
    HOST=0.0.0.0

WORKDIR /app/server

COPY --from=deps /app/server/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY --from=web /app/web/dist /app/web/dist

# O volume precisa pertencer ao usuario que roda o processo: o banco, as fotos
# e o segredo de sessao sao gravados ali.
RUN mkdir -p /app/data && chown -R node:node /app/data

USER node

EXPOSE 3000

# Usa o fetch nativo do Node: nao precisa de curl nem wget na imagem.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/saude').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "src/index.js"]
