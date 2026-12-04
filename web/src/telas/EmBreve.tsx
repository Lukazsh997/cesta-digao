interface Props {
  titulo: string;
  descricao: string;
}

/** Telas da Fase 2. A navegação já existe para o app shell ficar completo. */
export function EmBreve({ titulo, descricao }: Props) {
  return (
    <div className="secao">
      <h2>{titulo}</h2>
      <p className="aviso">{descricao}</p>
    </div>
  );
}
