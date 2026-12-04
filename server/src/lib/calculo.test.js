import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularCesta, subtotalDoItem } from './calculo.js';

test('subtotal de item com quantidade inteira', () => {
  assert.equal(subtotalDoItem({ quantidade: 3, preco_unit_centavos: 1890 }), 5670);
});

test('subtotal de item com quantidade fracionaria', () => {
  // meio quilo a R$ 32,90 o quilo
  assert.equal(subtotalDoItem({ quantidade: 0.5, preco_unit_centavos: 3290 }), 1645);
  // 0,333 kg a R$ 10,00: arredonda para o centavo
  assert.equal(subtotalDoItem({ quantidade: 0.333, preco_unit_centavos: 1000 }), 333);
});

test('cesta vazia nao quebra', () => {
  const r = calcularCesta();
  assert.deepEqual(r, {
    subtotal_itens: 0,
    total_extras: 0,
    custo_total: 0,
    margem_pct: 0,
    preco_sugerido: 0,
    lucro_centavos: 0,
  });
});

test('custos extras entram no custo total, nao no subtotal dos itens', () => {
  const r = calcularCesta({
    itens: [
      { quantidade: 1, preco_unit_centavos: 1890 },
      { quantidade: 2, preco_unit_centavos: 750 },
    ],
    extras: [
      { descricao: 'Cesta de vime', valor_centavos: 2500 },
      { descricao: 'Laco e celofane', valor_centavos: 800 },
    ],
  });

  assert.equal(r.subtotal_itens, 3390);
  assert.equal(r.total_extras, 3300);
  assert.equal(r.custo_total, 6690);
  // sem margem, o sugerido e o proprio custo
  assert.equal(r.preco_sugerido, 6690);
  assert.equal(r.lucro_centavos, 0);
});

test('margem aplica sobre o custo total, extras incluidos', () => {
  const r = calcularCesta({
    itens: [{ quantidade: 1, preco_unit_centavos: 10000 }],
    extras: [{ valor_centavos: 2000 }],
    margem_pct: 50,
  });

  assert.equal(r.custo_total, 12000);
  assert.equal(r.preco_sugerido, 18000);
  assert.equal(r.lucro_centavos, 6000);
});

test('margem com arredondamento de centavo', () => {
  // 3333 centavos com 30% = 4332,9 -> 4333
  const r = calcularCesta({
    itens: [{ quantidade: 1, preco_unit_centavos: 3333 }],
    margem_pct: 30,
  });
  assert.equal(r.preco_sugerido, 4333);
});

test('a soma dos subtotais exibidos bate com o subtotal da cesta', () => {
  // Se o arredondamento fosse feito so no total, cada linha mostrada ao lado
  // do produto nao fecharia com o rodape.
  const itens = [
    { quantidade: 0.5, preco_unit_centavos: 3290 },
    { quantidade: 1.5, preco_unit_centavos: 1799 },
    { quantidade: 0.333, preco_unit_centavos: 1000 },
  ];

  const somaDasLinhas = itens.reduce((s, i) => s + subtotalDoItem(i), 0);
  assert.equal(calcularCesta({ itens }).subtotal_itens, somaDasLinhas);
});

test('margem invalida ou negativa e tratada como zero', () => {
  for (const margem of [undefined, null, -10, Number.NaN]) {
    const r = calcularCesta({
      itens: [{ quantidade: 1, preco_unit_centavos: 1000 }],
      margem_pct: margem,
    });
    assert.equal(r.preco_sugerido, 1000, `margem ${margem} deveria valer zero`);
  }
});

test('preco nao inteiro no item nao contamina o total', () => {
  // Guarda contra float vazando do banco ou da rede.
  const r = calcularCesta({ itens: [{ quantidade: 2, preco_unit_centavos: 10.5 }] });
  assert.equal(r.custo_total, 0);
  assert.ok(Number.isInteger(r.custo_total));
});
