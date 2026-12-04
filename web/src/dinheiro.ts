/**
 * Espelho do helper do servidor. A regra vale dos dois lados: centavos inteiros
 * no estado e na rede, texto só na hora de mostrar.
 */

const FORMATO = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

/** 123456 -> "R$ 1.234,56" */
export function emReais(centavos: number): string {
  return FORMATO.format((Number.isInteger(centavos) ? centavos : 0) / 100);
}

/** 123456 -> "1234,56", para preencher campo de formulário. */
export function paraCampo(centavos: number): string {
  const n = Number.isInteger(centavos) ? centavos : 0;
  const abs = String(Math.abs(n)).padStart(3, '0');
  return `${n < 0 ? '-' : ''}${abs.slice(0, -2)},${abs.slice(-2)}`;
}

/** "12,50" -> 1250. null quando o texto não é um valor válido. */
export function paraCentavos(entrada: string): number | null {
  const texto = entrada.trim().replace(/\s/g, '').replace(/^R\$/i, '');
  if (!texto || texto.startsWith('-')) return null;

  const corte = Math.max(texto.lastIndexOf(','), texto.lastIndexOf('.'));
  let inteiros = texto;
  let decimais = '';

  if (corte !== -1) {
    const separador = texto[corte];
    const depois = texto.slice(corte + 1);

    if (!/^\d+$/.test(depois)) return null;

    if (depois.length <= 2) {
      inteiros = texto.slice(0, corte);
      decimais = depois;
    } else if (depois.length === 3 && separador === '.') {
      // "1.234" é ponto de milhar. Com vírgula ("12,345") é erro de digitação,
      // porque em português a vírgula é decimal — recusa, não adivinha.
    } else {
      return null;
    }
  }

  inteiros = inteiros.replace(/[.,]/g, '') || '0';
  if (!/^\d+$/.test(inteiros)) return null;
  if (decimais && !/^\d+$/.test(decimais)) return null;

  const centavos = Number.parseInt(inteiros + decimais.padEnd(2, '0'), 10);
  return Number.isSafeInteger(centavos) ? centavos : null;
}
