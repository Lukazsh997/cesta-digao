import { db } from '../db.js';
import { exigirLogin } from '../auth.js';
import { calcularCesta, subtotalDoItem } from '../lib/calculo.js';
import { centavosExatos, paraQuantidade } from '../lib/dinheiro.js';
import { urlsDaFoto } from '../lib/imagens.js';

const STATUS = new Set(['rascunho', 'finalizada']);

const SELECT_CESTA = `
  SELECT c.id, c.usuario_id, u.nome AS usuario_nome, c.nome, c.status,
         c.margem_pct, c.observacoes, c.criado_em, c.atualizado_em
    FROM cestas c
    LEFT JOIN usuarios u ON u.id = c.usuario_id`;

function itensDa(cestaId) {
  return db
    .prepare(
      `SELECT i.id, i.produto_id, i.nome_snapshot, i.quantidade, i.preco_unit_centavos,
              p.unidade, p.ativo AS produto_ativo, p.preco_centavos AS preco_atual_centavos,
              p.foto_path
         FROM cesta_itens i
         LEFT JOIN produtos p ON p.id = i.produto_id
        WHERE i.cesta_id = ?
        ORDER BY i.id`,
    )
    .all(cestaId)
    .map(({ foto_path, ...item }) => ({
      ...item,
      // A foto nao e congelada como o preco: mostra sempre a foto atual do produto.
      foto: urlsDaFoto(foto_path),
      produto_ativo: item.produto_ativo === null ? null : Boolean(item.produto_ativo),
      subtotal_centavos: subtotalDoItem(item),
    }));
}

function extrasDa(cestaId) {
  return db
    .prepare('SELECT id, descricao, valor_centavos FROM custos_extras WHERE cesta_id = ? ORDER BY id')
    .all(cestaId);
}

function montar(cesta) {
  if (!cesta) return null;
  const itens = itensDa(cesta.id);
  const extras = extrasDa(cesta.id);
  return {
    ...cesta,
    itens,
    extras,
    totais: calcularCesta({ itens, extras, margem_pct: cesta.margem_pct }),
  };
}

/**
 * Normaliza o corpo recebido. O preco de cada item e o ponto delicado:
 *
 *  - item SEM preco_unit_centavos  -> congela o preco atual do produto.
 *    E o caso de quem acabou de arrastar o produto para a cesta.
 *  - item COM preco_unit_centavos  -> respeita o que veio.
 *    E o caso de reabrir uma cesta salva: o preco de marco tem que continuar
 *    sendo o de marco, mesmo que o produto tenha sido reajustado depois.
 */
function normalizar(corpo, { exigirNome = true } = {}) {
  const erros = [];

  const nome = String(corpo?.nome ?? '').trim();
  if (exigirNome && !nome) erros.push('Dê um nome para a cesta.');

  const status = STATUS.has(corpo?.status) ? corpo.status : 'rascunho';

  const margemBruta = Number(corpo?.margem_pct ?? 0);
  const margem_pct = Number.isFinite(margemBruta) && margemBruta >= 0 ? Math.round(margemBruta) : 0;

  const observacoes = String(corpo?.observacoes ?? '').trim();

  const itens = [];
  for (const [indice, bruto] of (Array.isArray(corpo?.itens) ? corpo.itens : []).entries()) {
    const linha = indice + 1;

    const produtoId = Number(bruto?.produto_id);
    if (!Number.isInteger(produtoId)) {
      erros.push(`Item ${linha}: produto inválido.`);
      continue;
    }

    const produto = db
      .prepare('SELECT id, nome, preco_centavos FROM produtos WHERE id = ?')
      .get(produtoId);

    if (!produto) {
      erros.push(`Item ${linha}: produto não encontrado.`);
      continue;
    }

    const quantidade = paraQuantidade(bruto?.quantidade);
    if (quantidade === null) {
      erros.push(`Item ${linha}: quantidade deve ser maior que zero.`);
      continue;
    }

    let preco;
    if (bruto?.preco_unit_centavos === undefined || bruto.preco_unit_centavos === null) {
      preco = produto.preco_centavos;
    } else {
      preco = centavosExatos(bruto.preco_unit_centavos);
      if (preco === null) {
        erros.push(`Item ${linha}: preço inválido.`);
        continue;
      }
    }

    itens.push({
      produto_id: produto.id,
      nome_snapshot: String(bruto?.nome_snapshot ?? '').trim() || produto.nome,
      quantidade,
      preco_unit_centavos: preco,
    });
  }

  const extras = [];
  for (const [indice, bruto] of (Array.isArray(corpo?.extras) ? corpo.extras : []).entries()) {
    const linha = indice + 1;
    const descricao = String(bruto?.descricao ?? '').trim();
    const valor = centavosExatos(bruto?.valor_centavos);

    if (!descricao) {
      erros.push(`Custo extra ${linha}: informe a descrição.`);
      continue;
    }
    if (valor === null) {
      erros.push(`Custo extra ${linha}: valor inválido.`);
      continue;
    }

    extras.push({ descricao, valor_centavos: valor });
  }

  return { dados: { nome, status, margem_pct, observacoes, itens, extras }, erros };
}

function gravarFilhos(cestaId, itens, extras) {
  db.prepare('DELETE FROM cesta_itens WHERE cesta_id = ?').run(cestaId);
  db.prepare('DELETE FROM custos_extras WHERE cesta_id = ?').run(cestaId);

  const inserirItem = db.prepare(
    `INSERT INTO cesta_itens (cesta_id, produto_id, nome_snapshot, quantidade, preco_unit_centavos)
     VALUES (?, ?, ?, ?, ?)`,
  );
  for (const item of itens) {
    inserirItem.run(
      cestaId,
      item.produto_id,
      item.nome_snapshot,
      item.quantidade,
      item.preco_unit_centavos,
    );
  }

  const inserirExtra = db.prepare(
    'INSERT INTO custos_extras (cesta_id, descricao, valor_centavos) VALUES (?, ?, ?)',
  );
  for (const extra of extras) {
    inserirExtra.run(cestaId, extra.descricao, extra.valor_centavos);
  }
}

// Montar cesta sempre exige login, mesmo com AUTH_MODE=admin: a cesta pertence
// a alguem e fica salva no historico. Por isso exigirLogin e nao exigirLeitura.
export default async function rotasCestas(app) {
  app.get('/api/cestas', { preHandler: exigirLogin }, async () => {
    const cestas = db.prepare(`${SELECT_CESTA} ORDER BY c.criado_em DESC, c.id DESC`).all();

    return cestas.map((cesta) => {
      const itens = itensDa(cesta.id);
      const extras = extrasDa(cesta.id);
      return {
        ...cesta,
        qtd_itens: itens.length,
        totais: calcularCesta({ itens, extras, margem_pct: cesta.margem_pct }),
      };
    });
  });

  app.get('/api/cestas/:id', { preHandler: exigirLogin }, async (request, reply) => {
    const cesta = db.prepare(`${SELECT_CESTA} WHERE c.id = ?`).get(Number(request.params.id));
    if (!cesta) return reply.code(404).send({ erro: 'Cesta não encontrada.' });
    return montar(cesta);
  });

  app.post('/api/cestas', { preHandler: exigirLogin }, async (request, reply) => {
    const { dados, erros } = normalizar(request.body);
    if (erros.length) return reply.code(400).send({ erro: erros.join(' ') });

    const criar = db.transaction(() => {
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO cestas (usuario_id, nome, status, margem_pct, observacoes)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(
          request.usuario.id,
          dados.nome,
          dados.status,
          dados.margem_pct,
          dados.observacoes,
        );

      const id = Number(lastInsertRowid);
      gravarFilhos(id, dados.itens, dados.extras);
      return id;
    });

    const id = criar();
    return reply.code(201).send(montar(db.prepare(`${SELECT_CESTA} WHERE c.id = ?`).get(id)));
  });

  app.put('/api/cestas/:id', { preHandler: exigirLogin }, async (request, reply) => {
    const id = Number(request.params.id);
    const atual = db.prepare('SELECT id FROM cestas WHERE id = ?').get(id);
    if (!atual) return reply.code(404).send({ erro: 'Cesta não encontrada.' });

    const { dados, erros } = normalizar(request.body);
    if (erros.length) return reply.code(400).send({ erro: erros.join(' ') });

    const atualizar = db.transaction(() => {
      db.prepare(
        `UPDATE cestas
            SET nome = ?, status = ?, margem_pct = ?, observacoes = ?,
                atualizado_em = datetime('now')
          WHERE id = ?`,
      ).run(dados.nome, dados.status, dados.margem_pct, dados.observacoes, id);

      gravarFilhos(id, dados.itens, dados.extras);
    });

    atualizar();
    return montar(db.prepare(`${SELECT_CESTA} WHERE c.id = ?`).get(id));
  });

  app.delete('/api/cestas/:id', { preHandler: exigirLogin }, async (request, reply) => {
    const id = Number(request.params.id);
    const atual = db.prepare('SELECT id FROM cestas WHERE id = ?').get(id);
    if (!atual) return reply.code(404).send({ erro: 'Cesta não encontrada.' });

    // Itens e extras saem junto (ON DELETE CASCADE).
    db.prepare('DELETE FROM cestas WHERE id = ?').run(id);
    return { ok: true };
  });

  /**
   * Duplicar com reprecificar=true busca o preco de hoje de cada produto.
   * Com false, a copia nasce com os mesmos precos congelados do original.
   */
  app.post('/api/cestas/:id/duplicar', { preHandler: exigirLogin }, async (request, reply) => {
    const id = Number(request.params.id);
    const original = db.prepare(`${SELECT_CESTA} WHERE c.id = ?`).get(id);
    if (!original) return reply.code(404).send({ erro: 'Cesta não encontrada.' });

    const reprecificar = request.body?.reprecificar === true;
    const nome = String(request.body?.nome ?? '').trim() || `${original.nome} (cópia)`;

    const itens = itensDa(id).map((item) => ({
      produto_id: item.produto_id,
      nome_snapshot: item.nome_snapshot,
      quantidade: item.quantidade,
      // Omitir o preco faz o normalizar congelar o preco atual do produto.
      preco_unit_centavos: reprecificar ? undefined : item.preco_unit_centavos,
    }));

    const semProduto = itens.filter((item) => !Number.isInteger(item.produto_id));
    if (reprecificar && semProduto.length) {
      return reply.code(409).send({
        erro: 'Não dá para reprecificar: algum produto desta cesta foi apagado do cadastro.',
      });
    }

    const { dados, erros } = normalizar({
      nome,
      status: 'rascunho',
      margem_pct: original.margem_pct,
      observacoes: original.observacoes,
      itens,
      extras: extrasDa(id),
    });

    if (erros.length) return reply.code(400).send({ erro: erros.join(' ') });

    const duplicar = db.transaction(() => {
      const { lastInsertRowid } = db
        .prepare(
          `INSERT INTO cestas (usuario_id, nome, status, margem_pct, observacoes)
           VALUES (?, ?, 'rascunho', ?, ?)`,
        )
        .run(request.usuario.id, dados.nome, dados.margem_pct, dados.observacoes);

      const novoId = Number(lastInsertRowid);
      gravarFilhos(novoId, dados.itens, dados.extras);
      return novoId;
    });

    const novoId = duplicar();
    return reply
      .code(201)
      .send(montar(db.prepare(`${SELECT_CESTA} WHERE c.id = ?`).get(novoId)));
  });
}
