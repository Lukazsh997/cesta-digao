import { db } from '../db.js';
import { config } from '../config.js';
import { exigirAdmin, exigirLeitura } from '../auth.js';
import { centavosDeTexto, centavosExatos } from '../lib/dinheiro.js';
import { removerFoto, salvarFoto, urlsDaFoto } from '../lib/imagens.js';

const UNIDADES = new Set(['un', 'kg', 'g', 'l', 'ml', 'pct', 'cx', 'dz']);

const SELECT_BASE = `
  SELECT p.id, p.categoria_id, c.nome AS categoria_nome, p.nome, p.descricao,
         p.unidade, p.preco_centavos, p.foto_path, p.ativo,
         p.criado_em, p.atualizado_em
    FROM produtos p
    LEFT JOIN categorias c ON c.id = p.categoria_id`;

function emitir(linha) {
  if (!linha) return null;
  const { foto_path, ...resto } = linha;
  return { ...resto, ativo: Boolean(linha.ativo), foto: urlsDaFoto(foto_path) };
}

/** Aceita tanto multipart (com foto) quanto JSON puro. */
async function lerCorpo(request) {
  if (!request.isMultipart()) {
    return { campos: request.body ?? {}, foto: null, removerFotoAtual: false };
  }

  const campos = {};
  let foto = null;

  for await (const parte of request.parts()) {
    if (parte.type === 'file') {
      const conteudo = await parte.toBuffer();
      if (parte.fieldname === 'foto' && conteudo.length > 0) foto = conteudo;
      continue;
    }
    campos[parte.fieldname] = parte.value;
  }

  return { campos, foto, removerFotoAtual: campos.remover_foto === 'true' };
}

function validar(campos, { parcial = false } = {}) {
  const dados = {};
  const erros = [];

  if (!parcial || campos.nome !== undefined) {
    const nome = String(campos.nome ?? '').trim();
    if (!nome) erros.push('Informe o nome do produto.');
    dados.nome = nome;
  }

  if (!parcial || campos.preco !== undefined || campos.preco_centavos !== undefined) {
    // Os dois campos existem de proposito e NAO sao intercambiaveis:
    // preco_centavos ja vem convertido, preco e texto em reais. Em multipart
    // ambos chegam como string, entao quem decide e a chave, nao o tipo.
    const centavos =
      campos.preco_centavos !== undefined && campos.preco_centavos !== ''
        ? centavosExatos(campos.preco_centavos)
        : centavosDeTexto(campos.preco);

    if (centavos === null) erros.push('Preco invalido. Use algo como 12,50.');
    dados.preco_centavos = centavos;
  }

  if (!parcial || campos.unidade !== undefined) {
    const unidade = String(campos.unidade ?? 'un').trim().toLowerCase();
    if (!UNIDADES.has(unidade)) {
      erros.push(`Unidade invalida. Use uma destas: ${[...UNIDADES].join(', ')}.`);
    }
    dados.unidade = unidade;
  }

  if (!parcial || campos.descricao !== undefined) {
    dados.descricao = String(campos.descricao ?? '').trim();
  }

  if (!parcial || campos.categoria_id !== undefined) {
    const bruto = campos.categoria_id;
    if (bruto === undefined || bruto === null || bruto === '' || bruto === 'null') {
      dados.categoria_id = null;
    } else {
      const id = Number(bruto);
      if (!Number.isInteger(id)) {
        erros.push('Categoria invalida.');
      } else if (!db.prepare('SELECT id FROM categorias WHERE id = ?').get(id)) {
        erros.push('Categoria nao encontrada.');
      }
      dados.categoria_id = Number.isInteger(id) ? id : null;
    }
  }

  if (!parcial || campos.ativo !== undefined) {
    const bruto = campos.ativo;
    dados.ativo = bruto === undefined ? 1 : bruto === true || bruto === 'true' || bruto === 1 ? 1 : 0;
  }

  return { dados, erros };
}

export default async function rotasProdutos(app) {
  app.get('/api/produtos', { preHandler: exigirLeitura }, async (request) => {
    const { q, categoria_id: categoria, incluir_inativos: inativos } = request.query ?? {};

    const condicoes = [];
    const valores = [];

    if (inativos !== 'true') condicoes.push('p.ativo = 1');

    if (q) {
      condicoes.push('(p.nome LIKE ? OR p.descricao LIKE ?)');
      valores.push(`%${q}%`, `%${q}%`);
    }

    if (categoria) {
      condicoes.push('p.categoria_id = ?');
      valores.push(Number(categoria));
    }

    const onde = condicoes.length ? ` WHERE ${condicoes.join(' AND ')}` : '';
    const sql = `${SELECT_BASE}${onde} ORDER BY c.ordem, c.nome, p.nome`;

    return db.prepare(sql).all(...valores).map(emitir);
  });

  app.get('/api/produtos/:id', { preHandler: exigirLeitura }, async (request, reply) => {
    const linha = db.prepare(`${SELECT_BASE} WHERE p.id = ?`).get(Number(request.params.id));
    if (!linha) return reply.code(404).send({ erro: 'Produto nao encontrado.' });
    return emitir(linha);
  });

  app.post('/api/produtos', { preHandler: exigirAdmin }, async (request, reply) => {
    const { campos, foto } = await lerCorpo(request);
    const { dados, erros } = validar(campos);

    if (erros.length) return reply.code(400).send({ erro: erros.join(' ') });

    const fotoPath = foto ? await salvarFoto(foto) : null;

    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO produtos (categoria_id, nome, descricao, unidade, preco_centavos, foto_path, ativo)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        dados.categoria_id,
        dados.nome,
        dados.descricao,
        dados.unidade,
        dados.preco_centavos,
        fotoPath,
        dados.ativo,
      );

    const criado = db.prepare(`${SELECT_BASE} WHERE p.id = ?`).get(Number(lastInsertRowid));
    return reply.code(201).send(emitir(criado));
  });

  app.put('/api/produtos/:id', { preHandler: exigirAdmin }, async (request, reply) => {
    const id = Number(request.params.id);
    const atual = db.prepare('SELECT id, foto_path FROM produtos WHERE id = ?').get(id);
    if (!atual) return reply.code(404).send({ erro: 'Produto nao encontrado.' });

    const { campos, foto, removerFotoAtual } = await lerCorpo(request);
    const { dados, erros } = validar(campos, { parcial: true });

    if (erros.length) return reply.code(400).send({ erro: erros.join(' ') });

    let fotoPath = atual.foto_path;
    if (foto) {
      fotoPath = await salvarFoto(foto);
      await removerFoto(atual.foto_path);
    } else if (removerFotoAtual) {
      await removerFoto(atual.foto_path);
      fotoPath = null;
    }

    const colunas = [];
    const valores = [];

    for (const chave of ['categoria_id', 'nome', 'descricao', 'unidade', 'preco_centavos', 'ativo']) {
      if (dados[chave] !== undefined) {
        colunas.push(`${chave} = ?`);
        valores.push(dados[chave]);
      }
    }

    colunas.push('foto_path = ?');
    valores.push(fotoPath);
    colunas.push("atualizado_em = datetime('now')");
    valores.push(id);

    db.prepare(`UPDATE produtos SET ${colunas.join(', ')} WHERE id = ?`).run(...valores);

    return emitir(db.prepare(`${SELECT_BASE} WHERE p.id = ?`).get(id));
  });

  app.delete('/api/produtos/:id', { preHandler: exigirAdmin }, async (request, reply) => {
    const id = Number(request.params.id);
    const atual = db.prepare('SELECT id, foto_path FROM produtos WHERE id = ?').get(id);
    if (!atual) return reply.code(404).send({ erro: 'Produto nao encontrado.' });

    // Padrao e desativar, nao apagar: cestas antigas continuam legiveis e o
    // produto some do catalogo. O apagar definitivo e explicito.
    if (request.query?.definitivo === 'true') {
      await removerFoto(atual.foto_path);
      db.prepare('DELETE FROM produtos WHERE id = ?').run(id);
      return { ok: true, acao: 'removido' };
    }

    db.prepare("UPDATE produtos SET ativo = 0, atualizado_em = datetime('now') WHERE id = ?").run(id);
    return { ok: true, acao: 'desativado' };
  });

  app.get('/api/config', async () => ({
    authMode: config.authMode,
    unidades: [...UNIDADES],
  }));
}
