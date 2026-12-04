import { useEffect, useState } from 'react';
import { api, ehSemConexao, ErroApi } from '../api';
import { useCesta } from '../cesta/contexto';
import { emReais } from '../dinheiro';
import type { CestaResumo } from '../tipos';

interface Props {
  aoAbrir: () => void;
}

function quando(iso: string): string {
  // O SQLite devolve "2026-12-04 13:50:23" em UTC.
  const data = new Date(`${iso.replace(' ', 'T')}Z`);
  if (Number.isNaN(data.getTime())) return iso;
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function Historico({ aoAbrir }: Props) {
  const { carregar, cesta } = useCesta();
  const [cestas, setCestas] = useState<CestaResumo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [recado, setRecado] = useState('');

  async function recarregar() {
    setCestas(await api.cestas());
  }

  useEffect(() => {
    recarregar()
      .catch((falha) =>
        setErro(
          ehSemConexao(falha)
            ? 'Sem internet, e o histórico ainda não foi aberto neste aparelho.'
            : 'Não foi possível carregar o histórico.',
        ),
      )
      .finally(() => setCarregando(false));
  }, []);

  async function abrir(resumo: CestaResumo) {
    const temRascunho = cesta.itens.length > 0 || cesta.extras.length > 0;
    if (
      temRascunho &&
      !confirm('A cesta que você está montando será substituída. Continuar?')
    ) {
      return;
    }

    setErro('');
    try {
      carregar(await api.cesta(resumo.id));
      aoAbrir();
    } catch (falha) {
      // Sem internet só abre o que já foi aberto antes neste aparelho: é o que
      // o service worker tem guardado.
      setErro(
        ehSemConexao(falha)
          ? `Sem internet, e "${resumo.nome}" ainda não foi aberta neste aparelho. Abra com conexão uma vez para ela ficar disponível offline.`
          : 'Não foi possível abrir a cesta.',
      );
    }
  }

  async function duplicar(resumo: CestaResumo, reprecificar: boolean) {
    setErro('');
    try {
      const copia = await api.duplicarCesta(resumo.id, reprecificar);
      await recarregar();
      setRecado(
        reprecificar
          ? `"${copia.nome}" criada com os preços de hoje.`
          : `"${copia.nome}" criada com os preços congelados do original.`,
      );
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Falha ao duplicar a cesta.');
    }
  }

  async function excluir(resumo: CestaResumo) {
    if (!confirm(`Excluir "${resumo.nome}" definitivamente? Não dá para desfazer.`)) return;
    try {
      await api.excluirCesta(resumo.id);
      await recarregar();
      setRecado('Cesta excluída.');
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Não foi possível excluir a cesta.');
    }
  }

  return (
    <div className="secao">
      <h2>Histórico</h2>

      {erro && (
        <p className="aviso erro" role="alert">
          {erro}
        </p>
      )}
      {recado && <p className="aviso ok">{recado}</p>}
      {carregando && <p className="fraco">Carregando…</p>}

      {!carregando && cestas.length === 0 && (
        <p className="aviso">Nenhuma cesta salva ainda. Monte uma e toque em Salvar cesta.</p>
      )}

      <div className="cestas">
        {cestas.map((item) => (
          <article key={item.id} className="cartao-cesta">
            <div className="cabeca">
              <span className="nome">{item.nome}</span>
              <span className="meta">
                {quando(item.criado_em)} · {item.qtd_itens}{' '}
                {item.qtd_itens === 1 ? 'item' : 'itens'}
              </span>
            </div>

            <dl className="contas">
              <div>
                <dt>Itens</dt>
                <dd>{emReais(item.totais.subtotal_itens)}</dd>
              </div>
              <div>
                <dt>Extras</dt>
                <dd>{emReais(item.totais.total_extras)}</dd>
              </div>
              <div className="destaque">
                <dt>Custo</dt>
                <dd>{emReais(item.totais.custo_total)}</dd>
              </div>
              {item.totais.margem_pct > 0 && (
                <div className="destaque">
                  <dt>Sugerido ({item.totais.margem_pct}%)</dt>
                  <dd>{emReais(item.totais.preco_sugerido)}</dd>
                </div>
              )}
            </dl>

            <div className="linha">
              <button type="button" className="botao secundario" onClick={() => abrir(item)}>
                Abrir
              </button>
              <button type="button" className="botao secundario" onClick={() => duplicar(item, false)}>
                Duplicar
              </button>
              <button type="button" className="botao secundario" onClick={() => duplicar(item, true)}>
                Duplicar com preços de hoje
              </button>
              <button type="button" className="botao perigo" onClick={() => excluir(item)}>
                Excluir
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
