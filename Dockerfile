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
#
# --ignore-scripts nao e paranoia, e necessario: o better-sqlite3 traz um
# binding.gyp e nenhum script "install", e nesse caso o npm dispara
# "node-gyp rebuild" por conta propria, mesmo com o binario pronto dentro do
# pacote. Sem compilador na imagem slim, o build quebraria ali.
#
# Os tres modulos nativos resolvem o binario em tempo de require
# (node-gyp-build no better-sqlite3 e no argon2, pacote por plataforma no
# sharp), entao nenhum script de instalacao e preciso.
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# Falha o build aqui, e nao em producao, se algum binario nativo nao carregar.
RUN node -e "require('better-sqlite3'); require('sharp'); require('argon2'); console.log('modulos nativos ok')"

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
