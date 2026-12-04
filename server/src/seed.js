import { db, migrar } from './db.js';
import { anunciarAdmin, garantirAdmin } from './bootstrap.js';

// Cria o primeiro administrador fora do fluxo normal de inicializacao.
// O servidor ja faz isso sozinho ao subir com o banco vazio; este comando
// existe para quem prefere preparar o banco antes.
//
//   ADMIN_LOGIN=rubens ADMIN_SENHA='...' npm run seed

const novas = migrar();
if (novas.length) console.log(`migrations aplicadas: ${novas.join(', ')}`);

const resultado = await garantirAdmin();

if (resultado.criado) {
  anunciarAdmin(resultado);
} else {
  console.log('Ja existe usuario cadastrado. Nada a fazer.');
  console.log('Para trocar uma senha:  npm run senha -- <login>\n');
}

db.close();
