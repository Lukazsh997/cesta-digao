import crypto from 'node:crypto';
import { db } from './db.js';
import { hashSenha } from './auth.js';

// Categorias so para a tela nao abrir vazia. Da para apagar na interface.
const CATEGORIAS_PADRAO = [
  'Cafés e chás',
  'Pães e bolos',
  'Frios e queijos',
  'Doces',
  'Bebidas',
  'Utensílios',
];

function senhaSorteada() {
  // base64url de 12 bytes: 16 caracteres sem ambiguidade de digitacao.
  return crypto.randomBytes(12).toString('base64url');
}

/**
 * Garante que existe um administrador. Roda a cada inicializacao, mas so faz
 * algo quando NAO existe nenhum usuario — e o primeiro boot.
 *
 * Sem isso, quem sobe o container precisaria rodar um segundo comando antes de
 * conseguir entrar, e nao e obvio qual.
 *
 * @returns {{criado: boolean, login?: string, senha?: string, sorteada?: boolean}}
 */
export async function garantirAdmin() {
  const { total } = db.prepare('SELECT COUNT(*) AS total FROM usuarios').get();
  if (total > 0) return { criado: false };

  const login = (process.env.ADMIN_LOGIN ?? 'admin').trim() || 'admin';
  const nome = (process.env.ADMIN_NOME ?? 'Administrador').trim() || 'Administrador';

  const informada = process.env.ADMIN_SENHA;
  const senha = informada && informada.length > 0 ? informada : senhaSorteada();

  db.prepare(
    "INSERT INTO usuarios (nome, login, senha_hash, papel, ativo) VALUES (?, ?, ?, 'admin', 1)",
  ).run(nome, login, await hashSenha(senha));

  const inserir = db.prepare('INSERT OR IGNORE INTO categorias (nome, ordem) VALUES (?, ?)');
  CATEGORIAS_PADRAO.forEach((item, indice) => inserir.run(item, indice));

  return { criado: true, login, senha, sorteada: !informada };
}

/** Banner no log. Senha sorteada so aparece aqui, e uma unica vez. */
export function anunciarAdmin(resultado) {
  if (!resultado?.criado) return;

  const linhas = [
    '',
    '='.repeat(62),
    '  PRIMEIRO ACESSO - administrador criado',
    '',
    `  login: ${resultado.login}`,
    `  senha: ${resultado.senha}`,
    '',
  ];

  if (resultado.sorteada) {
    linhas.push(
      '  Esta senha foi sorteada e NAO sera exibida de novo.',
      '  Anote agora. Para trocar depois:',
      '',
      '    docker compose exec app npm run senha -- ' + resultado.login,
      '',
    );
  }

  linhas.push('='.repeat(62), '');
  console.log(linhas.join('\n'));
}
