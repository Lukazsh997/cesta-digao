import type { CestaEmMontagem } from '../tipos';

/*
 * Onde a cesta em montagem fica guardada no aparelho.
 *
 * IndexedDB em vez de localStorage porque:
 *  - localStorage é síncrono: cada tecla serializa e grava a cesta inteira na
 *    thread da tela, o que pesa quando ela cresce;
 *  - grava objetos estruturados, sem JSON.stringify/parse a cada mudança;
 *  - junto com navigator.storage.persist() (abaixo) o navegador deixa de
 *    apagar os dados do app por conta própria quando falta espaço.
 *
 * No iOS, o app instalado na tela inicial tem armazenamento próprio e não sofre
 * a limpeza de 7 dias sem uso que o Safari aplica a sites abertos no navegador.
 *
 * Sem dependência: são duas operações, não vale uma biblioteca.
 */

const BANCO = 'cesta-digao';
const VERSAO = 1;
const LOJA = 'rascunho';
const CHAVE = 'cesta-em-montagem';

// Onde a Fase 2 guardava. Lido uma vez para migrar e depois apagado.
const CHAVE_LEGADA = 'cesta-em-montagem';

let conexao: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  if (conexao) return conexao;
  conexao = new Promise<IDBDatabase>((resolver, rejeitar) => {
    const pedido = indexedDB.open(BANCO, VERSAO);
    pedido.onupgradeneeded = () => {
      if (!pedido.result.objectStoreNames.contains(LOJA)) {
        pedido.result.createObjectStore(LOJA);
      }
    };
    pedido.onsuccess = () => resolver(pedido.result);
    pedido.onerror = () => rejeitar(pedido.error);
    // Outra aba com versão antiga aberta. Não acontece hoje (VERSAO 1), mas sem
    // isso a promessa ficaria pendurada para sempre numa futura migração.
    pedido.onblocked = () => rejeitar(new Error('IndexedDB bloqueado por outra aba.'));
  }).catch((erro) => {
    conexao = null;
    throw erro;
  });
  return conexao;
}

async function operar<T>(
  modo: IDBTransactionMode,
  acao: (loja: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await abrir();
  return new Promise((resolver, rejeitar) => {
    const transacao = db.transaction(LOJA, modo);
    const pedido = acao(transacao.objectStore(LOJA));
    // Resolve no fim da transação, não do pedido: só aí a gravação é durável.
    transacao.oncomplete = () => resolver(pedido.result);
    transacao.onerror = () => rejeitar(transacao.error);
    transacao.onabort = () => rejeitar(transacao.error);
  });
}

function lerLegado(): CestaEmMontagem | null {
  try {
    const bruto = localStorage.getItem(CHAVE_LEGADA);
    return bruto ? (JSON.parse(bruto) as CestaEmMontagem) : null;
  } catch {
    return null;
  }
}

function apagarLegado() {
  try {
    localStorage.removeItem(CHAVE_LEGADA);
  } catch {
    // nada a fazer
  }
}

/** true quando o rascunho está no IndexedDB; false no plano B (localStorage). */
let usandoIndexedDB = typeof indexedDB !== 'undefined';

/**
 * Lê o rascunho guardado. Na primeira vez depois da atualização, traz o que a
 * Fase 2 deixou no localStorage para o IndexedDB.
 */
export async function lerRascunho(): Promise<unknown> {
  if (usandoIndexedDB) {
    try {
      const salvo = await operar('readonly', (loja) => loja.get(CHAVE));
      if (salvo !== undefined) return salvo;

      const legado = lerLegado();
      if (legado) {
        await operar('readwrite', (loja) => loja.put(legado, CHAVE));
        apagarLegado();
      }
      return legado;
    } catch {
      // Firefox em navegação privada antiga, ou IndexedDB corrompido: segue no
      // localStorage, que é o comportamento da Fase 2.
      usandoIndexedDB = false;
    }
  }
  return lerLegado();
}

export async function gravarRascunho(cesta: CestaEmMontagem): Promise<void> {
  if (usandoIndexedDB) {
    try {
      await operar('readwrite', (loja) => loja.put(cesta, CHAVE));
      return;
    } catch {
      usandoIndexedDB = false;
    }
  }
  try {
    localStorage.setItem(CHAVE_LEGADA, JSON.stringify(cesta));
  } catch {
    // Sem lugar nenhum para gravar (Safari privado): a cesta vive só na memória.
  }
}

/**
 * Pede ao navegador para não apagar os dados do app quando faltar espaço.
 * Chrome concede sozinho para PWA instalado ou site muito usado; Safari decide
 * por conta própria. Recusar não quebra nada, só deixa o rascunho sujeito à
 * limpeza automática do navegador.
 */
export async function pedirArmazenamentoPersistente(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}
