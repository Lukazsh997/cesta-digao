import type { Categoria, Produto, Sessao, Usuario } from './tipos';

export class ErroApi extends Error {
  status: number;
  constructor(mensagem: string, status: number) {
    super(mensagem);
    this.status = status;
  }
}

async function pedir<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  const resposta = await fetch(caminho, {
    credentials: 'same-origin',
    ...opcoes,
  });

  if (resposta.status === 204) return undefined as T;

  const texto = await resposta.text();
  const corpo = texto ? JSON.parse(texto) : null;

  if (!resposta.ok) {
    throw new ErroApi(corpo?.erro ?? 'Não foi possível completar a operação.', resposta.status);
  }

  return corpo as T;
}

function json(metodo: string, dados: unknown): RequestInit {
  return {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(dados),
  };
}

export const api = {
  sessao: () => pedir<Sessao>('/api/auth/sessao'),

  entrar: (login: string, senha: string) =>
    pedir<{ usuario: Usuario }>('/api/auth/login', json('POST', { login, senha })),

  sair: () => pedir<{ ok: true }>('/api/auth/logout', { method: 'POST' }),

  categorias: () => pedir<Categoria[]>('/api/categorias'),

  criarCategoria: (nome: string, ordem = 0) =>
    pedir<Categoria>('/api/categorias', json('POST', { nome, ordem })),

  removerCategoria: (id: number) =>
    pedir<{ ok: true }>(`/api/categorias/${id}`, { method: 'DELETE' }),

  produtos: (filtros: { q?: string; categoria_id?: number; incluirInativos?: boolean } = {}) => {
    const busca = new URLSearchParams();
    if (filtros.q) busca.set('q', filtros.q);
    if (filtros.categoria_id) busca.set('categoria_id', String(filtros.categoria_id));
    if (filtros.incluirInativos) busca.set('incluir_inativos', 'true');
    const query = busca.toString();
    return pedir<Produto[]>(`/api/produtos${query ? `?${query}` : ''}`);
  },

  salvarProduto: (dados: FormData, id?: number) =>
    pedir<Produto>(id ? `/api/produtos/${id}` : '/api/produtos', {
      method: id ? 'PUT' : 'POST',
      body: dados,
    }),

  desativarProduto: (id: number) =>
    pedir<{ ok: true; acao: string }>(`/api/produtos/${id}`, { method: 'DELETE' }),

  reativarProduto: (id: number) =>
    pedir<Produto>(`/api/produtos/${id}`, json('PUT', { ativo: true })),
};
