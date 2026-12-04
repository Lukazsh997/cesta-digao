import { useSyncExternalStore } from 'react';
import type { Sessao } from './tipos';

/* ---------- estado da conexão ---------- */

function assinar(avisar: () => void) {
  window.addEventListener('online', avisar);
  window.addEventListener('offline', avisar);
  return () => {
    window.removeEventListener('online', avisar);
    window.removeEventListener('offline', avisar);
  };
}

/**
 * navigator.onLine só é confiável no sentido "false": quando diz offline, está
 * offline. Quando diz online pode haver rede sem internet, e aí quem avisa é o
 * erro de SEM_CONEXAO da api.
 */
export function useOnline(): boolean {
  return useSyncExternalStore(
    assinar,
    () => navigator.onLine,
    () => true,
  );
}

/* ---------- última sessão conhecida ---------- */

// Abrir o app sem internet precisa saber quem estava logado. Guardamos só o
// que a tela usa (nome, papel, authMode). O cookie de sessão continua sendo a
// única credencial: qualquer requisição com internet é validada no servidor, e
// um 401 lá derruba esta cópia.
const CHAVE_SESSAO = 'ultima-sessao';

export function guardarSessao(sessao: Sessao): void {
  try {
    if (sessao.autenticado) localStorage.setItem(CHAVE_SESSAO, JSON.stringify(sessao));
    else localStorage.removeItem(CHAVE_SESSAO);
  } catch {
    // Safari em navegação privada: sem cópia, sem modo offline. Aceitável.
  }
}

export function sessaoGuardada(): Sessao | null {
  try {
    const bruto = localStorage.getItem(CHAVE_SESSAO);
    if (!bruto) return null;
    const sessao = JSON.parse(bruto) as Sessao;
    return sessao?.autenticado && sessao.usuario ? sessao : null;
  } catch {
    return null;
  }
}

/* ---------- limpeza ao sair ---------- */

// Caches do service worker com dados de quem estava logado. O catálogo fica:
// é o mesmo para todos da loja e deixa o próximo login abrir instantâneo.
// Os nomes vêm de runtimeCaching em vite.config.ts.
const CACHES_DO_USUARIO = ['api-cestas'];

export async function esquecerUsuario(): Promise<void> {
  guardarSessao({ autenticado: false, usuario: null, authMode: 'all' });
  if (!('caches' in window)) return;
  await Promise.all(CACHES_DO_USUARIO.map((nome) => caches.delete(nome)));
}
