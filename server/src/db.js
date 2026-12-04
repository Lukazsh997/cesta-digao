import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { config } from './config.js';

/**
 * O better-sqlite3 so procura o binario nativo quando o banco e aberto, nao no
 * import. Sem isto o usuario recebe um "Could not locate the bindings file"
 * com rastro de pilha e nenhuma pista do que fazer.
 */
function abrirBanco(caminho) {
  try {
    return new Database(caminho);
  } catch (causa) {
    const faltaBinario =
      causa?.code === 'MODULE_NOT_FOUND' || /bindings file|\.node/i.test(String(causa?.message));

    if (faltaBinario) {
      console.error(
        [
          '',
          'Nao foi possivel carregar o better-sqlite3 (modulo nativo).',
          `  Node em uso: ${process.version} (${process.platform}-${process.arch})`,
          '',
          'Quase sempre e node_modules incompleto ou de outra maquina.',
          'Rode dentro de server/:',
          '',
          '  npm ci',
          '',
          'Se persistir, apague node_modules e rode npm install de novo.',
          '',
        ].join('\n'),
      );
    }

    throw causa;
  }
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pastaMigrations = path.join(aqui, 'migrations');

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(config.uploadsDir, { recursive: true });

export const db = abrirBanco(config.dbPath);

// WAL deixa leitura e escrita concorrerem sem travar o processo.
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export function migrar() {
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    nome        TEXT PRIMARY KEY,
    aplicada_em TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  const aplicadas = new Set(
    db.prepare('SELECT nome FROM _migrations').all().map((linha) => linha.nome),
  );

  const arquivos = fs
    .readdirSync(pastaMigrations)
    .filter((nome) => nome.endsWith('.sql'))
    .sort();

  const novas = [];

  for (const arquivo of arquivos) {
    if (aplicadas.has(arquivo)) continue;

    const sql = fs.readFileSync(path.join(pastaMigrations, arquivo), 'utf8');

    // Cada migration e atomica: ou o arquivo inteiro entra, ou nada entra.
    const aplicar = db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO _migrations (nome) VALUES (?)').run(arquivo);
    });

    aplicar();
    novas.push(arquivo);
  }

  return novas;
}

export function limparSessoesExpiradas() {
  return db.prepare("DELETE FROM sessoes WHERE expira_em < datetime('now')").run().changes;
}
