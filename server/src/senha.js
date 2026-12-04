import crypto from 'node:crypto';
import { db, migrar } from './db.js';
import { hashSenha } from './auth.js';

// Troca a senha de um usuario. Saida de emergencia para quem perdeu a senha
// sorteada no primeiro boot.
//
//   npm run senha -- <login>              sorteia uma nova
//   NOVA_SENHA='...' npm run senha -- <login>

migrar();

const login = process.argv[2]?.trim();

if (!login) {
  console.error('\nInforme o login. Exemplo:\n  npm run senha -- admin\n');
  process.exit(1);
}

const usuario = db.prepare('SELECT id, nome FROM usuarios WHERE login = ?').get(login);

if (!usuario) {
  const existentes = db
    .prepare('SELECT login FROM usuarios ORDER BY login')
    .all()
    .map((linha) => linha.login);

  console.error(`\nUsuario "${login}" nao existe.`);
  console.error(existentes.length ? `Logins cadastrados: ${existentes.join(', ')}\n` : 'Nenhum usuario cadastrado.\n');
  process.exit(1);
}

const informada = process.env.NOVA_SENHA;
const senha = informada && informada.length > 0 ? informada : crypto.randomBytes(12).toString('base64url');

db.prepare('UPDATE usuarios SET senha_hash = ? WHERE id = ?').run(await hashSenha(senha), usuario.id);

// Derruba as sessoes abertas: trocar a senha tem que expulsar quem estava logado.
const { changes } = db.prepare('DELETE FROM sessoes WHERE usuario_id = ?').run(usuario.id);

console.log(`\nSenha de "${login}" trocada.`);
if (!informada) console.log(`  nova senha: ${senha}`);
if (changes) console.log(`  ${changes} sessao(oes) encerrada(s).`);
console.log('');

db.close();
