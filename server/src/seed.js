import crypto from 'node:crypto';
import { db, migrar } from './db.js';
import { hashSenha } from './auth.js';

// Cria o primeiro administrador. Rodar uma vez, depois do deploy:
//   ADMIN_LOGIN=rubens ADMIN_SENHA='...' npm run seed
// Sem ADMIN_SENHA uma senha forte e sorteada e impressa uma unica vez.

const novas = migrar();
if (novas.length) console.log(`migrations aplicadas: ${novas.join(', ')}`);

const login = (process.env.ADMIN_LOGIN ?? 'admin').trim();
const nome = (process.env.ADMIN_NOME ?? 'Administrador').trim();

const jaExiste = db.prepare('SELECT id FROM usuarios WHERE login = ?').get(login);

if (jaExiste) {
  console.log(`Usuario "${login}" ja existe. Nada a fazer.`);
  db.close();
  process.exit(0);
}

const senha = process.env.ADMIN_SENHA ?? crypto.randomBytes(12).toString('base64url');
const hash = await hashSenha(senha);

db.prepare("INSERT INTO usuarios (nome, login, senha_hash, papel, ativo) VALUES (?, ?, ?, 'admin', 1)").run(
  nome,
  login,
  hash,
);

console.log(`\nAdministrador criado.\n  login: ${login}`);

if (!process.env.ADMIN_SENHA) {
  console.log(`  senha: ${senha}`);
  console.log('\nAnote agora: esta senha nao volta a ser exibida.\n');
} else {
  console.log('  senha: a que voce informou em ADMIN_SENHA\n');
}

// Categorias iniciais, so para a tela nao abrir vazia. Pode apagar na interface.
const padrao = ['Cafes e chas', 'Paes e bolos', 'Frios e queijos', 'Doces', 'Bebidas', 'Utensilios'];
const inserir = db.prepare('INSERT OR IGNORE INTO categorias (nome, ordem) VALUES (?, ?)');
padrao.forEach((item, indice) => inserir.run(item, indice));

db.close();
