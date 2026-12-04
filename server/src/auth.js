import crypto from 'node:crypto';
import argon2 from 'argon2';
import { db } from './db.js';
import { config } from './config.js';

export const NOME_COOKIE = 'sid';

export function hashSenha(senha) {
  return argon2.hash(senha, { type: argon2.argon2id });
}

export async function conferirSenha(hash, senha) {
  try {
    return await argon2.verify(hash, senha);
  } catch {
    return false;
  }
}

export function criarSessao(usuarioId) {
  const id = crypto.randomBytes(32).toString('base64url');
  db.prepare(
    "INSERT INTO sessoes (id, usuario_id, expira_em) VALUES (?, ?, datetime('now', ?))",
  ).run(id, usuarioId, `+${config.sessaoDias} days`);
  return id;
}

export function encerrarSessao(id) {
  if (!id) return;
  db.prepare('DELETE FROM sessoes WHERE id = ?').run(id);
}

export function usuarioDaSessao(id) {
  if (!id) return null;
  return (
    db
      .prepare(
        `SELECT u.id, u.nome, u.login, u.papel
           FROM sessoes s
           JOIN usuarios u ON u.id = s.usuario_id
          WHERE s.id = ?
            AND s.expira_em > datetime('now')
            AND u.ativo = 1`,
      )
      .get(id) ?? null
  );
}

export function opcoesCookie() {
  return {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSeguro,
    signed: true,
    maxAge: config.sessaoDias * 24 * 60 * 60,
  };
}

/** Le o cookie assinado e pendura o usuario na request. Nunca bloqueia. */
export function identificar(request) {
  const bruto = request.cookies[NOME_COOKIE];
  if (!bruto) return null;

  const aberto = request.unsignCookie(bruto);
  if (!aberto.valid || !aberto.value) return null;

  request.sessaoId = aberto.value;
  return usuarioDaSessao(aberto.value);
}

function recusar(reply, status, mensagem) {
  return reply.code(status).send({ erro: mensagem });
}

/** Rota que so abre para quem esta logado, qualquer papel. */
export function exigirLogin(request, reply, done) {
  if (!request.usuario) return recusar(reply, 401, 'Sessao expirada ou ausente.');
  done();
}

/** Rota de escrita no cadastro: sempre exige login de administrador. */
export function exigirAdmin(request, reply, done) {
  if (!request.usuario) return recusar(reply, 401, 'Sessao expirada ou ausente.');
  if (request.usuario.papel !== 'admin') {
    return recusar(reply, 403, 'Apenas administradores podem alterar o cadastro.');
  }
  done();
}

/**
 * Leitura de catalogo. Com AUTH_MODE=all exige login, porque o catalogo
 * mostra preco de custo e o sistema fica exposto na internet.
 * Com AUTH_MODE=admin a leitura fica aberta.
 */
export function exigirLeitura(request, reply, done) {
  if (config.authMode === 'admin') return done();
  return exigirLogin(request, reply, done);
}
