import test from 'node:test';
import assert from 'node:assert/strict';
import { centavosDeTexto, centavosExatos, paraReais, paraQuantidade } from './dinheiro.js';

test('centavosDeTexto converte reais digitados', () => {
  const casos = [
    ['12,50', 1250],
    ['1.234,56', 123456],
    ['1234.56', 123456],
    ['18,9', 1890],
    ['12', 1200],
    ['7', 700],
    ['0,05', 5],
    ['R$ 42,00', 4200],
    ['1.234', 123400],
  ];

  for (const [entrada, esperado] of casos) {
    assert.equal(centavosDeTexto(entrada), esperado, `${entrada} deveria dar ${esperado}`);
  }
});

test('centavosDeTexto recusa o que nao e valor', () => {
  for (const entrada of ['abc', '', null, undefined, '-3', '12,345']) {
    assert.equal(centavosDeTexto(entrada), null, `${entrada} deveria ser recusado`);
  }
});

test('centavosExatos nao multiplica nada', () => {
  assert.equal(centavosExatos('1200'), 1200);
  assert.equal(centavosExatos(1200), 1200);
  assert.equal(centavosExatos('5'), 5);
  assert.equal(centavosExatos(0), 0);
});

test('centavosExatos recusa texto formatado e negativo', () => {
  for (const entrada of ['12,50', '1.200', 'abc', '', -5, 12.5]) {
    assert.equal(centavosExatos(entrada), null, `${entrada} deveria ser recusado`);
  }
});

// Esta e a regressao que motivou separar as duas funcoes: o frontend converte
// "12" para 1200 e manda em preco_centavos. Se o backend tratasse esse "1200"
// como reais, o produto seria gravado por R$ 1.200,00.
test('preco digitado como 12 vira R$ 12,00 na ida e na volta', () => {
  const doFrontend = centavosDeTexto('12');
  assert.equal(doFrontend, 1200);

  const noBackend = centavosExatos(String(doFrontend));
  assert.equal(noBackend, 1200);
  assert.equal(paraReais(noBackend), '12,00');
});

test('paraReais formata com duas casas', () => {
  assert.equal(paraReais(123456), '1234,56');
  assert.equal(paraReais(5), '0,05');
  assert.equal(paraReais(0), '0,00');
});

test('paraQuantidade aceita fracao e recusa zero', () => {
  assert.equal(paraQuantidade('0,5'), 0.5);
  assert.equal(paraQuantidade(2), 2);
  assert.equal(paraQuantidade('0'), null);
  assert.equal(paraQuantidade('abc'), null);
});
