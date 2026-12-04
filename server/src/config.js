import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const dataDir = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(process.cwd(), 'data');

const producao = process.env.NODE_ENV === 'production';

// AUTH_MODE=all  -> nada e acessivel sem login (padrao, decidido em 04/12/2026)
// AUTH_MODE=admin -> catalogo e montagem de cesta ficam abertos; cadastro exige login
const authMode = process.env.AUTH_MODE === 'admin' ? 'admin' : 'all';

/**
 * Segredo que assina o cookie de sessao.
 *
 * Preferencia: COOKIE_SECRET do ambiente. Sem ele, em producao, o segredo e
 * sorteado uma vez e guardado no volume de dados — assim quem so roda
 * "docker compose up" nao precisa gerar nada a mao, e as sessoes sobrevivem
 * ao restart do container. Em desenvolvimento fica efemero mesmo.
 */
function resolverSegredo() {
  const doAmbiente = process.env.COOKIE_SECRET ?? '';
  if (doAmbiente) return doAmbiente;

  if (!producao) return crypto.randomBytes(32).toString('hex');

  const arquivo = path.join(dataDir, 'cookie-secret');

  try {
    const salvo = fs.readFileSync(arquivo, 'utf8').trim();
    if (salvo) return salvo;
  } catch {
    // ainda nao existe: cai para a criacao abaixo
  }

  const novo = crypto.randomBytes(32).toString('hex');

  try {
    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(arquivo, `${novo}\n`, { mode: 0o600 });
    return novo;
  } catch (causa) {
    throw new Error(
      `Nao consegui gravar o segredo de sessao em ${arquivo}. ` +
        'Verifique a permissao do volume de dados, ou defina COOKIE_SECRET no ambiente. ' +
        `Causa: ${causa.message}`,
    );
  }
}

const cookieSecret = resolverSegredo();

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
  // No container o frontend fica em /app/web/dist e o processo roda em
  // /app/server, entao o caminho relativo continua valendo; WEB_DIST existe
  // para quem montar o build em outro lugar.
  webDist: process.env.WEB_DIST
    ? path.resolve(process.env.WEB_DIST)
    : path.resolve(process.cwd(), '..', 'web', 'dist'),
  // Limite por arquivo enviado, em bytes. Foto de celular raramente passa disso.
  fotoMaxBytes: Number(process.env.FOTO_MAX_BYTES ?? 12 * 1024 * 1024),
};
