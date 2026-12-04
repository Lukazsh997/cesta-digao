import { db } from '../db.js';
import { config } from '../config.js';
import {
  NOME_COOKIE,
  conferirSenha,
  criarSessao,
  encerrarSessao,
  exigirLogin,
  opcoesCookie,
} from '../auth.js';

// Freio simples de forca bruta. O sistema fica exposto na internet e o login
// e por senha, entao vale segurar tentativa repetida sem depender de servico
// externo. Em memoria: zera no restart, o que e aceitavel aqui.
const TENTATIVAS_MAX = 8;
const JANELA_MS = 15 * 60 * 1000;
const tentativas = new Map();

function chaveDe(request, login) {
  return `${request.ip}|${String(login ?? '').toLowerCase()}`;
}

function bloqueado(chave) {
  const registro = tentativas.get(chave);
  if (!registro) return false;
  if (Date.now() - registro.desde > JANELA_MS) {
    tentativas.delete(chave);
    return false;
  }
  return registro.contagem >= TENTATIVAS_MAX;
}

function registrarFalha(chave) {
  const registro = tentativas.get(chave);
  if (!registro || Date.now() - registro.desde > JANELA_MS) {
    tentativas.set(chave, { contagem: 1, desde: Date.now() });
    return;
  }
  registro.contagem += 1;
}

export default async function rotasAuth(app) {
  app.get('/api/auth/sessao', async (request) => ({
    autenticado: Boolean(request.usuario),
    usuario: request.usuario ?? null,
    authMode: config.authMode,
  }));

  app.post('/api/auth/login', async (request, reply) => {
    const { login, senha } = request.body ?? {};

    if (!login || !senha) {
      return reply.code(400).send({ erro: 'Informe login e senha.' });
    }

    const chave = chaveDe(request, login);
    if (bloqueado(chave)) {
      return reply
        .code(429)
        .send({ erro: 'Tentativas demais. Espere alguns minutos e tente de novo.' });
    }

    const usuario = db
      .prepare('SELECT id, nome, login, papel, senha_hash FROM usuarios WHERE login = ? AND ativo = 1')
      .get(String(login).trim());

    // Mensagem igual para login inexistente e senha errada: nao entrega quais
    // logins existem.
    const senhaOk = usuario ? await conferirSenha(usuario.senha_hash, senha) : false;

    if (!usuario || !senhaOk) {
      registrarFalha(chave);
      return reply.code(401).send({ erro: 'Login ou senha invalidos.' });
    }

    tentativas.delete(chave);

    const sid = criarSessao(usuario.id);
    reply.setCookie(NOME_COOKIE, sid, opcoesCookie());

    return {
      usuario: { id: usuario.id, nome: usuario.nome, login: usuario.login, papel: usuario.papel },
    };
  });

  app.post('/api/auth/logout', { preHandler: exigirLogin }, async (request, reply) => {
    encerrarSessao(request.sessaoId);
    reply.clearCookie(NOME_COOKIE, { path: '/' });
    return { ok: true };
  });
}
