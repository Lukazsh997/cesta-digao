import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { calcularCesta } from '../calculo';
import type {
  CestaEmMontagem,
  CestaSalva,
  ExtraCesta,
  ItemCesta,
  Produto,
  TotaisCesta,
} from '../tipos';

const CHAVE = 'cesta-em-montagem';

const VAZIA: CestaEmMontagem = {
  id: null,
  nome: '',
  margem_pct: 0,
  observacoes: '',
  itens: [],
  extras: [],
};

function ler(): CestaEmMontagem {
  try {
    const bruto = localStorage.getItem(CHAVE);
    if (!bruto) return VAZIA;
    const salvo = JSON.parse(bruto) as CestaEmMontagem;
    // Guarda contra formato antigo ou dado corrompido.
    if (!Array.isArray(salvo?.itens) || !Array.isArray(salvo?.extras)) return VAZIA;
    return { ...VAZIA, ...salvo };
  } catch {
    // Safari em navegação privada bloqueia localStorage. A cesta vive só na
    // memória nesse caso, o que é aceitável até a Fase 3 trazer o IndexedDB.
    return VAZIA;
  }
}

interface Contexto {
  cesta: CestaEmMontagem;
  totais: TotaisCesta;
  quantidadeDe: (produtoId: number) => number;
  adicionar: (produto: Produto) => void;
  definirQuantidade: (produtoId: number, quantidade: number) => void;
  remover: (produtoId: number) => void;
  adicionarExtra: (extra: ExtraCesta) => void;
  removerExtra: (indice: number) => void;
  definirCampo: <C extends 'nome' | 'margem_pct' | 'observacoes'>(
    campo: C,
    valor: CestaEmMontagem[C],
  ) => void;
  carregar: (salva: CestaSalva) => void;
  limpar: () => void;
}

const CestaContexto = createContext<Contexto | null>(null);

export function ProvedorCesta({ children }: { children: ReactNode }) {
  const [cesta, setCesta] = useState<CestaEmMontagem>(ler);

  useEffect(() => {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(cesta));
    } catch {
      // ver comentário em ler()
    }
  }, [cesta]);

  const quantidadeDe = useCallback(
    (produtoId: number) => cesta.itens.find((i) => i.produto_id === produtoId)?.quantidade ?? 0,
    [cesta.itens],
  );

  const adicionar = useCallback((produto: Produto) => {
    setCesta((atual) => {
      const existente = atual.itens.find((i) => i.produto_id === produto.id);

      // Produto que já está na cesta só ganha quantidade: o preço congelado
      // continua sendo o do primeiro momento em que ele entrou.
      if (existente) {
        return {
          ...atual,
          itens: atual.itens.map((i) =>
            i.produto_id === produto.id ? { ...i, quantidade: i.quantidade + 1 } : i,
          ),
        };
      }

      const novo: ItemCesta = {
        produto_id: produto.id,
        nome: produto.nome,
        unidade: produto.unidade,
        quantidade: 1,
        preco_unit_centavos: produto.preco_centavos,
        foto: produto.foto?.pequena ?? null,
      };

      return { ...atual, itens: [...atual.itens, novo] };
    });
  }, []);

  const definirQuantidade = useCallback((produtoId: number, quantidade: number) => {
    setCesta((atual) => ({
      ...atual,
      itens:
        quantidade > 0
          ? atual.itens.map((i) => (i.produto_id === produtoId ? { ...i, quantidade } : i))
          : atual.itens.filter((i) => i.produto_id !== produtoId),
    }));
  }, []);

  const remover = useCallback((produtoId: number) => {
    setCesta((atual) => ({
      ...atual,
      itens: atual.itens.filter((i) => i.produto_id !== produtoId),
    }));
  }, []);

  const adicionarExtra = useCallback((extra: ExtraCesta) => {
    setCesta((atual) => ({ ...atual, extras: [...atual.extras, extra] }));
  }, []);

  const removerExtra = useCallback((indice: number) => {
    setCesta((atual) => ({
      ...atual,
      extras: atual.extras.filter((_, i) => i !== indice),
    }));
  }, []);

  const definirCampo = useCallback(
    <C extends 'nome' | 'margem_pct' | 'observacoes'>(campo: C, valor: CestaEmMontagem[C]) => {
      setCesta((atual) => ({ ...atual, [campo]: valor }));
    },
    [],
  );

  /** Traz uma cesta do histórico para edição, preservando os preços congelados. */
  const carregar = useCallback((salva: CestaSalva) => {
    setCesta({
      id: salva.id,
      nome: salva.nome,
      margem_pct: salva.margem_pct,
      observacoes: salva.observacoes,
      itens: salva.itens.map((item) => ({
        produto_id: item.produto_id ?? 0,
        nome: item.nome_snapshot,
        unidade: item.unidade ?? 'un',
        quantidade: item.quantidade,
        preco_unit_centavos: item.preco_unit_centavos,
        foto: item.foto?.pequena ?? null,
      })),
      extras: salva.extras.map(({ descricao, valor_centavos }) => ({ descricao, valor_centavos })),
    });
  }, []);

  const limpar = useCallback(() => setCesta(VAZIA), []);

  const totais = useMemo(
    () => calcularCesta(cesta.itens, cesta.extras, cesta.margem_pct),
    [cesta.itens, cesta.extras, cesta.margem_pct],
  );

  const valor = useMemo<Contexto>(
    () => ({
      cesta,
      totais,
      quantidadeDe,
      adicionar,
      definirQuantidade,
      remover,
      adicionarExtra,
      removerExtra,
      definirCampo,
      carregar,
      limpar,
    }),
    [
      cesta,
      totais,
      quantidadeDe,
      adicionar,
      definirQuantidade,
      remover,
      adicionarExtra,
      removerExtra,
      definirCampo,
      carregar,
      limpar,
    ],
  );

  return <CestaContexto.Provider value={valor}>{children}</CestaContexto.Provider>;
}

export function useCesta(): Contexto {
  const contexto = useContext(CestaContexto);
  if (!contexto) throw new Error('useCesta precisa estar dentro de ProvedorCesta.');
  return contexto;
}
