import { useEffect, useMemo, useState } from 'react';
import { api, ehSemConexao } from '../api';
import { emReais } from '../dinheiro';
import { useCesta } from '../cesta/contexto';
import type { Categoria, Produto } from '../tipos';
import { InstalarApp } from '../componentes/InstalarApp';

export function Catalogo() {
  const { adicionar, quantidadeDe } = useCesta();
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState<number | ''>('');
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;

    Promise.all([api.produtos(), api.categorias()])
      .then(([listaProdutos, listaCategorias]) => {
        if (!ativo) return;
        setProdutos(listaProdutos);
        setCategorias(listaCategorias);
      })
      .catch(
        (falha) =>
          ativo &&
          setErro(
            ehSemConexao(falha)
              ? 'Sem internet, e o catálogo ainda não foi aberto neste aparelho.'
              : 'Não foi possível carregar o catálogo.',
          ),
      )
      .finally(() => ativo && setCarregando(false));

    return () => {
      ativo = false;
    };
  }, []);

  // Filtro no cliente: o catálogo é pequeno e assim funciona offline também.
  const visiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return produtos.filter((produto) => {
      if (categoria !== '' && produto.categoria_id !== categoria) return false;
      if (!termo) return true;
      return (
        produto.nome.toLowerCase().includes(termo) ||
        produto.descricao.toLowerCase().includes(termo)
      );
    });
  }, [produtos, busca, categoria]);

  return (
    <div className="secao">
      <InstalarApp />

      <div className="linha">
        <label style={{ flex: '2 1 200px' }}>
          Buscar
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Nome do produto"
          />
        </label>

        <label>
          Categoria
          <select
            value={categoria}
            onChange={(e) => setCategoria(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">Todas</option>
            {categorias.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nome}
              </option>
            ))}
          </select>
        </label>
      </div>

      {erro && <p className="aviso erro">{erro}</p>}
      {carregando && <p className="fraco">Carregando…</p>}

      {!carregando && !erro && visiveis.length === 0 && (
        <p className="aviso">
          Nenhum produto por aqui ainda. Cadastre o primeiro na aba Admin.
        </p>
      )}

      <div className="grade">
        {visiveis.map((produto) => (
          <article key={produto.id} className="cartao">
            <div className="midia">
              {produto.foto ? (
                <img className="foto" src={produto.foto.pequena} alt={produto.nome} loading="lazy" />
              ) : (
                <div className="vazio" aria-hidden="true">
                  ▦
                </div>
              )}
            </div>
            <div className="corpo">
              <span className="nome">{produto.nome}</span>
              <span className="preco">{emReais(produto.preco_centavos)}</span>
              <span className="meta">
                por {produto.unidade}
                {produto.categoria_nome ? ` · ${produto.categoria_nome}` : ''}
              </span>

              <div className="linha" style={{ marginTop: 'auto', paddingTop: 8 }}>
                <button type="button" className="botao" onClick={() => adicionar(produto)}>
                  {quantidadeDe(produto.id) > 0
                    ? `Na cesta (${String(quantidadeDe(produto.id)).replace('.', ',')})`
                    : 'Adicionar'}
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
