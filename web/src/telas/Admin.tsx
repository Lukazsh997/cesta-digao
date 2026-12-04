import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, ErroApi } from '../api';
import { emReais, paraCampo, paraCentavos } from '../dinheiro';
import type { Categoria, Produto } from '../tipos';

const UNIDADES = ['un', 'kg', 'g', 'l', 'ml', 'pct', 'cx', 'dz'];

const VAZIO = {
  nome: '',
  categoria_id: '' as number | '',
  preco: '',
  unidade: 'un',
  descricao: '',
  ativo: true,
};

export function Admin() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [form, setForm] = useState({ ...VAZIO });
  const [editando, setEditando] = useState<number | null>(null);
  const [removerFoto, setRemoverFoto] = useState(false);
  const [erro, setErro] = useState('');
  const [recado, setRecado] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [novaCategoria, setNovaCategoria] = useState('');
  // Desativado sai da lista por padrão. Ele continua existindo por causa das
  // cestas antigas, mas poluir o cadastro com produto fora de uso confunde.
  const [mostrarInativos, setMostrarInativos] = useState(false);

  const campoFoto = useRef<HTMLInputElement>(null);

  async function recarregar(comInativos = mostrarInativos) {
    const [listaProdutos, listaCategorias] = await Promise.all([
      api.produtos({ incluirInativos: comInativos }),
      api.categorias(),
    ]);
    setProdutos(listaProdutos);
    setCategorias(listaCategorias);
  }

  useEffect(() => {
    recarregar(mostrarInativos).catch(() => setErro('Não foi possível carregar o cadastro.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mostrarInativos]);

  function limpar() {
    setForm({ ...VAZIO });
    setEditando(null);
    setRemoverFoto(false);
    if (campoFoto.current) campoFoto.current.value = '';
  }

  function editar(produto: Produto) {
    setForm({
      nome: produto.nome,
      categoria_id: produto.categoria_id ?? '',
      preco: paraCampo(produto.preco_centavos),
      unidade: produto.unidade,
      descricao: produto.descricao,
      ativo: produto.ativo,
    });
    setEditando(produto.id);
    setRemoverFoto(false);
    if (campoFoto.current) campoFoto.current.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function salvar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');
    setRecado('');

    if (!form.nome.trim()) {
      setErro('Informe o nome do produto.');
      return;
    }

    const centavos = paraCentavos(form.preco);
    if (centavos === null) {
      setErro('Preço inválido. Use algo como 12,50.');
      return;
    }

    const dados = new FormData();
    dados.set('nome', form.nome.trim());
    dados.set('preco_centavos', String(centavos));
    dados.set('unidade', form.unidade);
    dados.set('descricao', form.descricao.trim());
    dados.set('categoria_id', form.categoria_id === '' ? '' : String(form.categoria_id));
    dados.set('ativo', String(form.ativo));
    if (removerFoto) dados.set('remover_foto', 'true');

    const arquivo = campoFoto.current?.files?.[0];
    if (arquivo) dados.set('foto', arquivo);

    setSalvando(true);
    try {
      await api.salvarProduto(dados, editando ?? undefined);
      setRecado(editando ? 'Produto atualizado.' : 'Produto cadastrado.');
      limpar();
      await recarregar();
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Falha ao salvar o produto.');
    } finally {
      setSalvando(false);
    }
  }

  async function desativar(produto: Produto) {
    if (!confirm(`Desativar "${produto.nome}"? Ele sai do catálogo, mas continua nas cestas antigas.`)) {
      return;
    }
    try {
      await api.desativarProduto(produto.id);
      if (editando === produto.id) limpar();
      await recarregar();
      setRecado(
        mostrarInativos
          ? 'Produto desativado.'
          : 'Produto desativado. Marque "Mostrar desativados" para trazê-lo de volta.',
      );
    } catch {
      setErro('Não foi possível desativar o produto.');
    }
  }

  async function reativar(produto: Produto) {
    try {
      await api.reativarProduto(produto.id);
      await recarregar();
      setRecado('Produto reativado.');
    } catch {
      setErro('Não foi possível reativar o produto.');
    }
  }

  async function criarCategoria() {
    const nome = novaCategoria.trim();
    if (!nome) return;
    try {
      await api.criarCategoria(nome, categorias.length);
      setNovaCategoria('');
      await recarregar();
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Falha ao criar a categoria.');
    }
  }

  return (
    <div className="secao">
      <h2>{editando ? 'Editando produto' : 'Novo produto'}</h2>

      {erro && (
        <p className="aviso erro" role="alert">
          {erro}
        </p>
      )}
      {recado && <p className="aviso ok">{recado}</p>}

      <form className="form" onSubmit={salvar}>
        <label>
          Nome
          <input
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            required
          />
        </label>

        <div className="linha">
          <label>
            Preço de custo
            <input
              value={form.preco}
              onChange={(e) => setForm({ ...form, preco: e.target.value })}
              inputMode="decimal"
              placeholder="12,50"
              required
            />
          </label>

          <label>
            Unidade
            <select
              value={form.unidade}
              onChange={(e) => setForm({ ...form, unidade: e.target.value })}
            >
              {UNIDADES.map((unidade) => (
                <option key={unidade} value={unidade}>
                  {unidade}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          Categoria
          <select
            value={form.categoria_id}
            onChange={(e) =>
              setForm({ ...form, categoria_id: e.target.value ? Number(e.target.value) : '' })
            }
          >
            <option value="">Sem categoria</option>
            {categorias.map((item) => (
              <option key={item.id} value={item.id}>
                {item.nome}
              </option>
            ))}
          </select>
        </label>

        <label>
          Descrição
          <textarea
            value={form.descricao}
            onChange={(e) => setForm({ ...form, descricao: e.target.value })}
          />
        </label>

        <label>
          Foto
          {/* capture="environment" abre a câmera traseira direto no celular. */}
          <input ref={campoFoto} type="file" accept="image/*" capture="environment" />
        </label>

        {editando && (
          <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <input
              type="checkbox"
              checked={removerFoto}
              onChange={(e) => setRemoverFoto(e.target.checked)}
              style={{ width: 'auto', minHeight: 0 }}
            />
            Remover a foto atual
          </label>
        )}

        <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <input
            type="checkbox"
            checked={form.ativo}
            onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
            style={{ width: 'auto', minHeight: 0 }}
          />
          Ativo no catálogo
        </label>

        <div className="linha">
          <button type="submit" className="botao" disabled={salvando}>
            {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Cadastrar produto'}
          </button>
          {editando && (
            <button type="button" className="botao secundario" onClick={limpar}>
              Cancelar
            </button>
          )}
        </div>
      </form>

      <h2>Produtos cadastrados ({produtos.length})</h2>

      <label style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <input
          type="checkbox"
          checked={mostrarInativos}
          onChange={(e) => setMostrarInativos(e.target.checked)}
          style={{ width: 'auto', minHeight: 0 }}
        />
        Mostrar desativados
      </label>

      {produtos.length === 0 && (
        <p className="aviso">
          {mostrarInativos
            ? 'Nenhum produto cadastrado ainda.'
            : 'Nenhum produto ativo. Se você desativou algum, marque a caixa acima.'}
        </p>
      )}

      <div className="grade">
        {produtos.map((produto) => (
          <article key={produto.id} className={`cartao${produto.ativo ? '' : ' inativo'}`}>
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
              <span className="meta">por {produto.unidade}</span>
              {!produto.ativo && <span className="selo">desativado</span>}
              <div className="linha" style={{ marginTop: 'auto', paddingTop: 8 }}>
                {produto.ativo ? (
                  <>
                    <button type="button" className="botao secundario" onClick={() => editar(produto)}>
                      Editar
                    </button>
                    <button type="button" className="botao perigo" onClick={() => desativar(produto)}>
                      Desativar
                    </button>
                  </>
                ) : (
                  <button type="button" className="botao" onClick={() => reativar(produto)}>
                    Reativar
                  </button>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>

      <h2>Categorias</h2>

      <div className="linha">
        <input
          value={novaCategoria}
          onChange={(e) => setNovaCategoria(e.target.value)}
          placeholder="Nova categoria"
        />
        <button type="button" className="botao" onClick={criarCategoria}>
          Adicionar
        </button>
      </div>

      <ul className="lista-simples">
        {categorias.map((item) => (
          <li key={item.id}>
            <span>{item.nome}</span>
            <button
              type="button"
              className="botao perigo"
              onClick={async () => {
                if (!confirm(`Remover a categoria "${item.nome}"? Os produtos ficam sem categoria.`)) {
                  return;
                }
                await api.removerCategoria(item.id);
                await recarregar();
              }}
            >
              Remover
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
