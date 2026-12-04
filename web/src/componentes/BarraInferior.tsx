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
}

export function BarraInferior({ ativa, aoTrocar, mostrarAdmin }: Props) {
  const abas = mostrarAdmin ? ABAS : ABAS.filter((aba) => aba.id !== 'admin');

  return (
    <nav className="barra" aria-label="Navegação principal">
      {abas.map((aba) => (
        <button
          key={aba.id}
          type="button"
          onClick={() => aoTrocar(aba.id)}
          aria-current={ativa === aba.id ? 'page' : undefined}
        >
          <span className="marca" aria-hidden="true">
            {aba.marca}
          </span>
          {aba.rotulo}
        </button>
      ))}
    </nav>
  );
}
