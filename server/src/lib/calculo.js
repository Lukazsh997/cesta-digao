/**
 * Calculo da cesta. Tudo em centavos inteiros, do comeco ao fim.
 *
 * A cadeia e esta:
 *   subtotal dos itens  = soma de (quantidade x preco congelado do item)
 *   + custos extras     = embalagem, cesta, laco, mao de obra, frete
 *   = custo total da composicao
 *   x (1 + margem)      = preco de venda sugerido
 *
 * O arredondamento acontece UMA vez por item, nao no fim. Somar valores ja
 * inteiros nunca introduz erro; arredondar so no total deixaria o subtotal
 * exibido de cada linha sem bater com a soma.
 */

/** Subtotal de uma linha. A quantidade pode ser fracionaria (0,5 kg). */
export function subtotalDoItem(item) {
  const quantidade = Number(item?.quantidade) || 0;
  const preco = Number.isInteger(item?.preco_unit_centavos) ? item.preco_unit_centavos : 0;
  return Math.round(quantidade * preco);
}

export function calcularCesta({ itens = [], extras = [], margem_pct = 0 } = {}) {
  const subtotal_itens = itens.reduce((soma, item) => soma + subtotalDoItem(item), 0);

  const total_extras = extras.reduce(
    (soma, extra) => soma + (Number.isInteger(extra?.valor_centavos) ? extra.valor_centavos : 0),
    0,
  );

  const custo_total = subtotal_itens + total_extras;

  const margem = Number.isFinite(margem_pct) && margem_pct > 0 ? margem_pct : 0;
  // (100 + margem) / 100 em vez de 1 + margem/100: evita somar 1 a uma fracao
  // binaria, que e onde o float costuma escorregar.
  const preco_sugerido = Math.round((custo_total * (100 + margem)) / 100);

  return {
    subtotal_itens,
    total_extras,
    custo_total,
    margem_pct: margem,
    preco_sugerido,
    lucro_centavos: preco_sugerido - custo_total,
  };
}
