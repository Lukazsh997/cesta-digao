import { db } from '../db.js';
import { exigirAdmin, exigirLeitura } from '../auth.js';

export default async function rotasCategorias(app) {
  app.get('/api/categorias', { preHandler: exigirLeitura }, async () =>
    db.prepare('SELECT id, nome, ordem FROM categorias ORDER BY ordem, nome').all(),
  );

  app.post('/api/categorias', { preHandler: exigirAdmin }, async (request, reply) => {
    const nome = String(request.body?.nome ?? '').trim();
    const ordem = Number(request.body?.ordem ?? 0);

    if (!nome) return reply.code(400).send({ erro: 'Informe o nome da categoria.' });

    const jaExiste = db.prepare('SELECT id FROM categorias WHERE nome = ?').get(nome);
    if (jaExiste) return reply.code(409).send({ erro: 'Ja existe uma categoria com esse nome.' });

    const { lastInsertRowid } = db
      .prepare('INSERT INTO categorias (nome, ordem) VALUES (?, ?)')
      .run(nome, Number.isFinite(ordem) ? ordem : 0);

    return reply.code(201).send({ id: Number(lastInsertRowid), nome, ordem });
  });

  app.put('/api/categorias/:id', { preHandler: exigirAdmin }, async (request, reply) => {
    const id = Number(request.params.id);
    const atual = db.prepare('SELECT id FROM categorias WHERE id = ?').get(id);
    if (!atual) return reply.code(404).send({ erro: 'Categoria nao encontrada.' });

    const nome = String(request.body?.nome ?? '').trim();
    if (!nome) return reply.code(400).send({ erro: 'Informe o nome da categoria.' });

    const conflito = db.prepare('SELECT id FROM categorias WHERE nome = ? AND id <> ?').get(nome, id);
    if (conflito) return reply.code(409).send({ erro: 'Ja existe uma categoria com esse nome.' });

    const ordem = Number(request.body?.ordem ?? 0);
    db.prepare('UPDATE categorias SET nome = ?, ordem = ? WHERE id = ?').run(
      nome,
      Number.isFinite(ordem) ? ordem : 0,
      id,
    );

    return { id, nome, ordem };
  });

  app.delete('/api/categorias/:id', { preHandler: exigirAdmin }, async (request, reply) => {
    const id = Number(request.params.id);
    const atual = db.prepare('SELECT id FROM categorias WHERE id = ?').get(id);
    if (!atual) return reply.code(404).send({ erro: 'Categoria nao encontrada.' });

    // Os produtos nao somem junto: categoria_id vira NULL (ON DELETE SET NULL).
    db.prepare('DELETE FROM categorias WHERE id = ?').run(id);
    return { ok: true };
  });
}
