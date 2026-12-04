/**
 * Conversao de dinheiro sem float em nenhum ponto.
 *
 * O banco guarda INTEGER em centavos. A interface digita "12,50" ou "1.234,56".
 * Fazer Number("12.50") * 100 produz 1249.9999999999998 em alguns valores, e o
 * erro se acumula no total da cesta, entao a conversao e feita sobre o texto.
 *
 * Sao DUAS funcoes de propositos diferentes, e misturar as duas ja custou um
 * bug: campo multipart chega sempre como string, entao "1200" vindo do
 * frontend (que ja converteu) era lido como 1200 reais e virava R$ 1.200,00.
 *
 *   centavosDeTexto  - texto em REAIS digitado por gente    "12,50" -> 1250
 *   centavosExatos   - centavos que ja vem prontos          "1250"  -> 1250
 */

const SO_DIGITOS = /^\d+$/;

/** Texto em reais -> centavos. null quando nao da para converter. */
export function centavosDeTexto(entrada) {
  if (entrada === null || entrada === undefined || entrada === '') return null;

  const texto = String(entrada).trim().replace(/\s/g, '').replace(/^R\$/i, '');
  if (!texto || texto.startsWith('-')) return null;

  const corte = Math.max(texto.lastIndexOf(','), texto.lastIndexOf('.'));

  let inteiros = texto;
  let decimais = '';

  if (corte !== -1) {
    const separador = texto[corte];
    const depois = texto.slice(corte + 1);

    if (!SO_DIGITOS.test(depois)) return null;

    if (depois.length <= 2) {
      // "12,50" e "1234.56": separador decimal.
      inteiros = texto.slice(0, corte);
      decimais = depois;
    } else if (depois.length === 3 && separador === '.') {
      // "1.234": ponto de milhar, como se escreve em portugues.
      // Com virgula isso seria "12,345", que em portugues e erro de digitacao
      // (a virgula e decimal), entao cai no return null abaixo.
    } else {
      return null;
    }
  }

  inteiros = inteiros.replace(/[.,]/g, '') || '0';
  if (!SO_DIGITOS.test(inteiros)) return null;
  if (decimais && !SO_DIGITOS.test(decimais)) return null;

  const centavos = Number.parseInt(inteiros + decimais.padEnd(2, '0'), 10);
  return Number.isSafeInteger(centavos) ? centavos : null;
}

/**
 * Centavos que ja vem prontos, como numero ou como string de digitos.
 * Nao multiplica nada: "1250" vale 1250 centavos, e nao 1250 reais.
 */
export function centavosExatos(entrada) {
  if (entrada === null || entrada === undefined || entrada === '') return null;

  if (typeof entrada === 'number') {
    return Number.isInteger(entrada) && entrada >= 0 ? entrada : null;
  }

  const texto = String(entrada).trim();
  if (!SO_DIGITOS.test(texto)) return null;

  const centavos = Number.parseInt(texto, 10);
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
