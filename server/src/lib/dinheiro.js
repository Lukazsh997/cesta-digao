/**
 * Conversao de dinheiro sem float em nenhum ponto.
 *
 * O banco guarda INTEGER em centavos. A interface digita "12,50" ou "1.234,56".
 * Fazer Number("12.50") * 100 produz 1249.9999999999998 em alguns valores, e o
 * erro se acumula no total da cesta, entao a conversao e feita sobre o texto.
 */

const SO_DIGITOS = /^\d+$/;

/**
 * Aceita centavos ja inteiros (12345) ou texto em reais ("123,45", "1.234,56",
 * "1234.56"). Devolve inteiro de centavos ou null se nao der para converter.
 */
export function paraCentavos(entrada) {
  if (entrada === null || entrada === undefined || entrada === '') return null;

  if (typeof entrada === 'number') {
    return Number.isInteger(entrada) && entrada >= 0 ? entrada : null;
  }

  let texto = String(entrada).trim().replace(/\s/g, '').replace(/^R\$/i, '');
  if (!texto) return null;

  const negativo = texto.startsWith('-');
  if (negativo) return null;

  const ultimaVirgula = texto.lastIndexOf(',');
  const ultimoPonto = texto.lastIndexOf('.');
  const corte = Math.max(ultimaVirgula, ultimoPonto);

  let inteiros = texto;
  let decimais = '';

  if (corte !== -1) {
    const depois = texto.slice(corte + 1);
    // Um separador seguido de 1 ou 2 digitos e decimal; 3 digitos e milhar.
    if (depois.length <= 2 && SO_DIGITOS.test(depois)) {
      inteiros = texto.slice(0, corte);
      decimais = depois;
    }
  }

  inteiros = inteiros.replace(/[.,]/g, '');
  if (inteiros === '') inteiros = '0';
  if (!SO_DIGITOS.test(inteiros)) return null;
  if (decimais && !SO_DIGITOS.test(decimais)) return null;

  const centavos = Number.parseInt(inteiros + decimais.padEnd(2, '0'), 10);
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/** 12345 -> "123,45". Sem simbolo de moeda, para a interface decidir. */
export function paraReais(centavos) {
  const n = Number.isInteger(centavos) ? centavos : 0;
  const sinal = n < 0 ? '-' : '';
  const abs = String(Math.abs(n)).padStart(3, '0');
  return `${sinal}${abs.slice(0, -2)},${abs.slice(-2)}`;
}

/** Quantidade aceita fracao (0,5 kg), mas precisa ser positiva e finita. */
export function paraQuantidade(entrada) {
  if (entrada === null || entrada === undefined || entrada === '') return null;
  const n = typeof entrada === 'number' ? entrada : Number(String(entrada).replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 1000) / 1000;
}
