import type { Aba } from '../tipos';

const ABAS: { id: Aba; marca: string; rotulo: string }[] = [
  { id: 'catalogo', marca: '▦', rotulo: 'Catálogo' },
  { id: 'cesta', marca: '▣', rotulo: 'Cesta' },
  { id: 'historico', marca: '≡', rotulo: 'Histórico' },
  { id: 'admin', marca: '⚙', rotulo: 'Admin' },
];

interface Props {
  ativa: Aba;
  aoTrocar: (aba: Aba) => void;
  mostrarAdmin: boolean;
  itensNaCesta: number;
}

export function BarraInferior({ ativa, aoTrocar, mostrarAdmin, itensNaCesta }: Props) {
  const abas = mostrarAdmin ? ABAS : ABAS.filter((aba) => aba.id !== 'admin');

  return (
    <nav className="barra" aria-label="Navegação principal">
      {abas.map((aba) => {
        const contagem = aba.id === 'cesta' ? itensNaCesta : 0;

        return (
          <button
            key={aba.id}
            type="button"
            onClick={() => aoTrocar(aba.id)}
            aria-current={ativa === aba.id ? 'page' : undefined}
          >
            <span className="marca" aria-hidden="true">
              {aba.marca}
              {contagem > 0 && <span className="contador">{contagem}</span>}
            </span>
            {aba.rotulo}
            {contagem > 0 && (
              <span className="sr">
                , {contagem} {contagem === 1 ? 'item' : 'itens'}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
