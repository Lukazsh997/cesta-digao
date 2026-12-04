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

export interface TotaisCesta {
  subtotal_itens: number;
  total_extras: number;
  custo_total: number;
  margem_pct: number;
  preco_sugerido: number;
  lucro_centavos: number;
}

/** Item da cesta em montagem, no navegador. */
export interface ItemCesta {
  produto_id: number;
  nome: string;
  unidade: string;
  quantidade: number;
  /** Congelado no instante em que o produto entrou na cesta. */
  preco_unit_centavos: number;
  foto: string | null;
}

export interface ExtraCesta {
  descricao: string;
  valor_centavos: number;
}

export interface CestaEmMontagem {
  /** Preenchido quando a cesta veio do histórico; null enquanto é nova. */
  id: number | null;
  nome: string;
  margem_pct: number;
  observacoes: string;
  itens: ItemCesta[];
  extras: ExtraCesta[];
}

/** Item como o servidor devolve. */
export interface ItemSalvo {
  id: number;
  produto_id: number | null;
  nome_snapshot: string;
  quantidade: number;
  preco_unit_centavos: number;
  subtotal_centavos: number;
  unidade: string | null;
  produto_ativo: boolean | null;
  preco_atual_centavos: number | null;
  /** Foto atual do produto; null se ele não tem foto ou foi apagado. */
  foto: FotoUrls | null;
}

export interface ExtraSalvo extends ExtraCesta {
  id: number;
}

export interface CestaSalva {
  id: number;
  usuario_id: number | null;
  usuario_nome: string | null;
  nome: string;
  status: 'rascunho' | 'finalizada';
  margem_pct: number;
  observacoes: string;
  criado_em: string;
  atualizado_em: string;
  itens: ItemSalvo[];
  extras: ExtraSalvo[];
  totais: TotaisCesta;
}

export interface CestaResumo extends Omit<CestaSalva, 'itens' | 'extras'> {
  qtd_itens: number;
}
