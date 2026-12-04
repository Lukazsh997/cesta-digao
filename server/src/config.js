import path from 'node:path';
import crypto from 'node:crypto';

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');

const producao = process.env.NODE_ENV === 'production';

// AUTH_MODE=all  -> nada e acessivel sem login (padrao, decidido em 04/12/2026)
// AUTH_MODE=admin -> catalogo e montagem de cesta ficam abertos; cadastro exige login
const authMode = process.env.AUTH_MODE === 'admin' ? 'admin' : 'all';

let cookieSecret = process.env.COOKIE_SECRET ?? '';
if (!cookieSecret) {
  if (producao) {
    throw new Error('COOKIE_SECRET e obrigatorio em producao. Gere com: openssl rand -hex 32');
  }
  // Em desenvolvimento um segredo efemero basta: derruba as sessoes a cada restart.
  cookieSecret = crypto.randomBytes(32).toString('hex');
}

export const config = {
  porta: Number(process.env.PORT ?? 3000),
  host: process.env.HOST ?? '0.0.0.0',
  producao,
  authMode,
  cookieSecret,
  // Em producao o Caddy termina o TLS, entao o cookie pode exigir HTTPS.
  cookieSeguro: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : producao,
  sessaoDias: Number(process.env.SESSAO_DIAS ?? 30),
  dataDir,
  dbPath: path.join(dataDir, 'cesta.db'),
  uploadsDir: path.join(dataDir, 'uploads'),
  webDist: path.resolve(process.cwd(), '..', 'web', 'dist'),
  // Limite por arquivo enviado, em bytes. Foto de celular raramente passa disso.
  fotoMaxBytes: Number(process.env.FOTO_MAX_BYTES ?? 12 * 1024 * 1024),
};
