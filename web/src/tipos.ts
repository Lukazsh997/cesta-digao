export type Papel = 'admin' | 'operador';

export interface Usuario {
  id: number;
  nome: string;
  login: string;
  papel: Papel;
}

export interface Categoria {
  id: number;
  nome: string;
  ordem: number;
}

export interface FotoUrls {
  pequena: string;
  grande: string;
}

export interface Produto {
  id: number;
  categoria_id: number | null;
  categoria_nome: string | null;
  nome: string;
  descricao: string;
  unidade: string;
  /** Sempre inteiro, em centavos. Nunca dividir antes de somar. */
  preco_centavos: number;
  ativo: boolean;
  foto: FotoUrls | null;
  criado_em: string;
  atualizado_em: string;
}

export interface Sessao {
  autenticado: boolean;
  usuario: Usuario | null;
  authMode: 'all' | 'admin';
}

export type Aba = 'catalogo' | 'cesta' | 'historico' | 'admin';
