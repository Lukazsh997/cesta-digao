import fs from 'node:fs';
import path from 'node:path';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import estatico from '@fastify/static';

import { config } from './config.js';
import { db, migrar, limparSessoesExpiradas } from './db.js';
import { identificar } from './auth.js';
import rotasAuth from './routes/auth.js';
import rotasCategorias from './routes/categorias.js';
import rotasProdutos from './routes/produtos.js';

const app = Fastify({
  logger: config.producao
    ? { level: 'info' }
    : { level: 'info', transport: { target: 'pino-pretty' } },
  // O Caddy fica na frente; sem isso request.ip seria sempre o do proxy e o
  // freio de forca bruta trancaria todo mundo junto.
  trustProxy: true,
  bodyLimit: 1024 * 1024,
});

await app.register(cookie, { secret: config.cookieSecret });

await app.register(multipart, {
  limits: { fileSize: config.fotoMaxBytes, files: 1, fields: 20 },
});

// Toda request sabe quem e, mesmo nas rotas abertas.
app.addHook('preHandler', async (request) => {
  request.usuario = identificar(request);
});

await app.register(rotasAuth);
await app.register(rotasCategorias);
await app.register(rotasProdutos);

app.get('/api/saude', async () => ({ ok: true, authMode: config.authMode }));

// Fotos dos produtos.
await app.register(estatico, {
  root: config.uploadsDir,
  prefix: '/uploads/',
  decorateReply: false,
  immutable: true,
  maxAge: '30d',
});

// Frontend compilado. So existe depois de `npm run build` em web/.
const temFrontend = fs.existsSync(path.join(config.webDist, 'index.html'));

if (temFrontend) {
  await app.register(estatico, {
    root: config.webDist,
    prefix: '/',
    decorateReply: false,
    setHeaders(resposta, caminho) {
      // O service worker nunca pode ficar presa em cache, senao a atualizacao
      // do app nao chega em quem ja instalou.
      if (/(sw|workbox-[^/]+)\.js$/.test(caminho) || caminho.endsWith('manifest.webmanifest')) {
        resposta.setHeader('cache-control', 'no-cache');
      }
    },
  });
}

app.setNotFoundHandler((request, reply) => {
  if (request.url.startsWith('/api/') || request.url.startsWith('/uploads/')) {
    return reply.code(404).send({ erro: 'Rota nao encontrada.' });
  }
  if (!temFrontend) {
    return reply.code(404).send({ erro: 'Frontend ainda nao foi compilado. Rode: npm run build em web/.' });
  }
  // SPA: qualquer rota de tela cai no index.html.
  return reply.type('text/html').send(fs.readFileSync(path.join(config.webDist, 'index.html')));
});

const novas = migrar();
if (novas.length) app.log.info({ migrations: novas }, 'migrations aplicadas');

const faxina = setInterval(() => {
  const removidas = limparSessoesExpiradas();
  if (removidas) app.log.info({ removidas }, 'sessoes expiradas removidas');
}, 6 * 60 * 60 * 1000);
faxina.unref();

for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, async () => {
    app.log.info('encerrando');
    await app.close();
    db.close();
    process.exit(0);
  });
}

await app.listen({ port: config.porta, host: config.host });
app.log.info(
  { authMode: config.authMode, dataDir: config.dataDir, frontend: temFrontend },
  'servidor no ar',
);
