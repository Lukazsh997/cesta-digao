import { useState } from 'react';
import { api, ehSemConexao, ErroApi } from '../api';
import { useCesta } from '../cesta/contexto';
import { subtotalDoItem } from '../calculo';
import { emReais, paraCentavos } from '../dinheiro';

interface Props {
  aoSalvar: () => void;
}

/**
 * Foto pequena do item. A URL fica guardada na cesta em montagem (localStorage);
 * se a foto do produto for trocada depois, o arquivo antigo some do servidor e
 * a imagem cai no mesmo marcador de "sem foto" do catálogo em vez de quebrar.
 */
function Miniatura({ src, alt }: { src: string | null; alt: string }) {
  const [falhou, setFalhou] = useState(false);

  return (
    <div className="miniatura">
      {src && !falhou ? (
        <img src={src} alt={alt} loading="lazy" onError={() => setFalhou(true)} />
      ) : (
        <span aria-hidden="true">▦</span>
      )}
    </div>
  );
}

export function Cesta({ aoSalvar }: Props) {
  const {
    cesta,
    totais,
    definirQuantidade,
    remover,
    adicionarExtra,
    removerExtra,
    definirCampo,
    limpar,
  } = useCesta();

  const [descricaoExtra, setDescricaoExtra] = useState('');
  const [valorExtra, setValorExtra] = useState('');
  const [erro, setErro] = useState('');
  const [recado, setRecado] = useState('');
  const [salvando, setSalvando] = useState(false);

  function incluirExtra() {
    setErro('');
    const descricao = descricaoExtra.trim();
    const centavos = paraCentavos(valorExtra);

    if (!descricao) return setErro('Descreva o custo extra.');
    if (centavos === null) return setErro('Valor do custo extra inválido. Use algo como 25,00.');

    adicionarExtra({ descricao, valor_centavos: centavos });
    setDescricaoExtra('');
    setValorExtra('');
  }

  async function salvar() {
    setErro('');
    setRecado('');

    if (!cesta.nome.trim()) return setErro('Dê um nome para a cesta antes de salvar.');
    if (cesta.itens.length === 0) return setErro('A cesta está vazia.');

    setSalvando(true);
    try {
      const salva = await api.salvarCesta(cesta);
      limpar();
      setRecado(`"${salva.nome}" salva no histórico.`);
      aoSalvar();
    } catch (falha) {
      if (ehSemConexao(falha)) {
        // Nada se perde: o rascunho já está gravado no aparelho e só sai
        // dele quando o servidor confirma (limpar() acima).
        setErro(
          'Sem internet. A cesta continua guardada neste aparelho; toque em Salvar de novo quando a conexão voltar.',
        );
      } else {
        setErro(falha instanceof ErroApi ? falha.message : 'Falha ao salvar a cesta.');
      }
    } finally {
      setSalvando(false);
    }
  }

  if (cesta.itens.length === 0 && cesta.extras.length === 0) {
    return (
      <div className="secao">
        <h2>Cesta</h2>
        {recado && <p className="aviso ok">{recado}</p>}
        <p className="aviso">
          A cesta está vazia. Vá ao catálogo e toque em Adicionar nos produtos que entram nela.
        </p>
      </div>
    );
  }

  return (
    <div className="secao com-barra-total">
      <h2>{cesta.id ? 'Editando cesta salva' : 'Montando a cesta'}</h2>

      {erro && (
        <p className="aviso erro" role="alert">
          {erro}
        </p>
      )}
      {recado && <p className="aviso ok">{recado}</p>}

      <label>
        Nome da cesta
        <input
          value={cesta.nome}
          onChange={(e) => definirCampo('nome', e.target.value)}
          placeholder="Cesta Dia das Mães P"
        />
      </label>

      <h3 style={{ margin: 0, fontSize: 16 }}>Itens ({cesta.itens.length})</h3>

      <ul className="itens">
        {cesta.itens.map((item) => (
          <li key={item.produto_id}>
            <Miniatura key={item.foto ?? ''} src={item.foto} alt={item.nome} />

            <div className="dados">
              <span className="nome">{item.nome}</span>
              <span className="meta">
                {emReais(item.preco_unit_centavos)} por {item.unidade}
              </span>
            </div>

            <div className="stepper">
              <button
                type="button"
                aria-label={`Diminuir ${item.nome}`}
                onClick={() =>
                  definirQuantidade(item.produto_id, Math.round((item.quantidade - 1) * 1000) / 1000)
                }
              >
                −
              </button>
              <input
                aria-label={`Quantidade de ${item.nome}`}
                inputMode="decimal"
                value={String(item.quantidade).replace('.', ',')}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(',', '.'));
                  if (Number.isFinite(n) && n >= 0) definirQuantidade(item.produto_id, n);
                }}
              />
              <button
                type="button"
                aria-label={`Aumentar ${item.nome}`}
                onClick={() => definirQuantidade(item.produto_id, item.quantidade + 1)}
              >
                +
              </button>
            </div>

            <span className="subtotal">{emReais(subtotalDoItem(item))}</span>

            <button
              type="button"
              className="remover"
              aria-label={`Remover ${item.nome}`}
              onClick={() => remover(item.produto_id)}
            >
              ✕
            </button>
          </li>
        ))}
      </ul>

      <h3 style={{ margin: 0, fontSize: 16 }}>Custos extras</h3>
      <p className="fraco" style={{ margin: 0 }}>
        O que não é produto do catálogo: embalagem, cesta de vime, laço, mão de obra, frete.
      </p>

      {cesta.extras.length > 0 && (
        <ul className="lista-simples">
          {cesta.extras.map((extra, indice) => (
            <li key={`${extra.descricao}-${indice}`}>
              <span>{extra.descricao}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <strong>{emReais(extra.valor_centavos)}</strong>
                <button
                  type="button"
                  className="remover"
                  aria-label={`Remover ${extra.descricao}`}
                  onClick={() => removerExtra(indice)}
                >
                  ✕
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="linha">
        <input
          value={descricaoExtra}
          onChange={(e) => setDescricaoExtra(e.target.value)}
          placeholder="Cesta de vime"
          style={{ flex: '2 1 160px' }}
        />
        <input
          value={valorExtra}
          onChange={(e) => setValorExtra(e.target.value)}
          inputMode="decimal"
          placeholder="25,00"
        />
        <button type="button" className="botao secundario" onClick={incluirExtra}>
          Incluir
        </button>
      </div>

      <div className="linha">
        <label>
          Margem sobre o custo (%)
          <input
            inputMode="numeric"
            value={String(cesta.margem_pct)}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/\D/g, ''));
              definirCampo('margem_pct', Number.isFinite(n) ? n : 0);
            }}
          />
        </label>
      </div>

      <label>
        Observações
        <textarea
          value={cesta.observacoes}
          onChange={(e) => definirCampo('observacoes', e.target.value)}
          placeholder="Entrega, montagem, o que mais precisar lembrar"
        />
      </label>

      <div className="linha">
        <button type="button" className="botao perigo" onClick={limpar}>
          Esvaziar cesta
        </button>
      </div>

      <div className="barra-total">
        <div className="contas">
          <span>
            Itens <strong>{emReais(totais.subtotal_itens)}</strong>
          </span>
          <span>
            Extras <strong>{emReais(totais.total_extras)}</strong>
          </span>
          <span className="destaque">
            Custo <strong>{emReais(totais.custo_total)}</strong>
          </span>
          {totais.margem_pct > 0 && (
            <span className="destaque">
              Sugerido <strong>{emReais(totais.preco_sugerido)}</strong>
            </span>
          )}
        </div>
        <button type="button" className="botao" onClick={salvar} disabled={salvando}>
          {salvando ? 'Salvando…' : cesta.id ? 'Salvar alterações' : 'Salvar cesta'}
        </button>
      </div>
    </div>
  );
}
