import type {
  CestaEmMontagem,
  CestaResumo,
  CestaSalva,
  Categoria,
  Produto,
  Sessao,
  Usuario,
} from './tipos';

export class ErroApi extends Error {
  status: number;
  constructor(mensagem: string, status: number) {
    super(mensagem);
    this.status = status;
  }
}

/** status 0: a requisição nem chegou ao servidor (sem internet, servidor fora). */
export const SEM_CONEXAO = 0;

export function ehSemConexao(erro: unknown): boolean {
  return erro instanceof ErroApi && erro.status === SEM_CONEXAO;
}

async function pedir<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  let resposta: Response;
  try {
    resposta = await fetch(caminho, {
      credentials: 'same-origin',
      ...opcoes,
    });
  } catch {
    // fetch só rejeita quando não houve resposta nenhuma. Com o service worker
    // no meio, é também o que acontece quando a rede falha e não há cópia.
    throw new ErroApi(
      'Sem conexão com o servidor. Confira a internet e tente de novo.',
      SEM_CONEXAO,
    );
  }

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

  cestas: () => pedir<CestaResumo[]>('/api/cestas'),

  cesta: (id: number) => pedir<CestaSalva>(`/api/cestas/${id}`),

  salvarCesta: (cesta: CestaEmMontagem) => {
    // O servidor recebe o preço congelado de cada item. Omitir o campo faria
    // ele pegar o preço de hoje, o que reescreveria uma cesta antiga.
    const corpo = {
      nome: cesta.nome,
      margem_pct: cesta.margem_pct,
      observacoes: cesta.observacoes,
      status: 'finalizada' as const,
      itens: cesta.itens.map((item) => ({
        produto_id: item.produto_id,
        nome_snapshot: item.nome,
        quantidade: item.quantidade,
        preco_unit_centavos: item.preco_unit_centavos,
      })),
      extras: cesta.extras,
    };

    return cesta.id
      ? pedir<CestaSalva>(`/api/cestas/${cesta.id}`, json('PUT', corpo))
      : pedir<CestaSalva>('/api/cestas', json('POST', corpo));
  },

  duplicarCesta: (id: number, reprecificar: boolean) =>
    pedir<CestaSalva>(`/api/cestas/${id}/duplicar`, json('POST', { reprecificar })),

  excluirCesta: (id: number) => pedir<{ ok: true }>(`/api/cestas/${id}`, { method: 'DELETE' }),
};
