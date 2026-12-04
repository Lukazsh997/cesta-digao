import type { ExtraCesta, ItemCesta, TotaisCesta } from './tipos';

/**
 * Espelho de server/src/lib/calculo.js. As duas contas precisam dar o mesmo
 * resultado: esta roda a cada tecla digitada, a do servidor manda no que fica
 * salvo. O arredondamento é por item, não no total, senão o subtotal mostrado
 * em cada linha não fecha com o rodapé.
 */

export function subtotalDoItem(item: Pick<ItemCesta, 'quantidade' | 'preco_unit_centavos'>): number {
  const quantidade = Number(item.quantidade) || 0;
  const preco = Number.isInteger(item.preco_unit_centavos) ? item.preco_unit_centavos : 0;
  return Math.round(quantidade * preco);
}

export function calcularCesta(
  itens: ItemCesta[],
  extras: ExtraCesta[],
  margemPct: number,
): TotaisCesta {
  const subtotal_itens = itens.reduce((soma, item) => soma + subtotalDoItem(item), 0);

  const total_extras = extras.reduce(
    (soma, extra) => soma + (Number.isInteger(extra.valor_centavos) ? extra.valor_centavos : 0),
    0,
  );

  const custo_total = subtotal_itens + total_extras;
  const margem = Number.isFinite(margemPct) && margemPct > 0 ? margemPct : 0;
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
