import { useEffect, useState } from 'react';
import { api } from './api';
import { BarraInferior } from './componentes/BarraInferior';
import { ProvedorCesta, useCesta } from './cesta/contexto';
import { Login } from './telas/Login';
import { Catalogo } from './telas/Catalogo';
import { Cesta } from './telas/Cesta';
import { Historico } from './telas/Historico';
import { Admin } from './telas/Admin';
import type { Aba, Sessao, Usuario } from './tipos';

function Logado({ sessao, aoSair }: { sessao: Sessao; aoSair: () => void }) {
  const [aba, setAba] = useState<Aba>('catalogo');
  const { cesta } = useCesta();

  const ehAdmin = sessao.usuario?.papel === 'admin';
  const itensNaCesta = cesta.itens.length;

  return (
    <div className="app">
      <header className="topo">
        <h1>Cesta Digão</h1>
        {sessao.usuario && (
          <span className="quem">
            {sessao.usuario.nome} <button type="button" className="sair" onClick={aoSair}>sair</button>
          </span>
        )}
      </header>

      <main className="conteudo">
        {aba === 'catalogo' && <Catalogo />}
        {aba === 'cesta' && <Cesta aoSalvar={() => setAba('historico')} />}
        {aba === 'historico' && <Historico aoAbrir={() => setAba('cesta')} />}
        {aba === 'admin' && ehAdmin && <Admin />}
      </main>

      <BarraInferior
        ativa={aba}
        aoTrocar={setAba}
        mostrarAdmin={Boolean(ehAdmin)}
        itensNaCesta={itensNaCesta}
      />
    </div>
  );
}

export function App() {
  const [sessao, setSessao] = useState<Sessao | null>(null);

  useEffect(() => {
    api
      .sessao()
      .then(setSessao)
      // Servidor fora do ar ou primeiro acesso offline: trata como deslogado.
      .catch(() => setSessao({ autenticado: false, usuario: null, authMode: 'all' }));
  }, []);

  if (!sessao) {
    return (
      <div className="login">
        <p className="fraco">Carregando…</p>
      </div>
    );
  }

  const entrar = (usuario: Usuario) => setSessao({ ...sessao, autenticado: true, usuario });

  // Com AUTH_MODE=all nenhuma tela abre sem login. Com admin, só o cadastro exige.
  if (sessao.authMode === 'all' && !sessao.autenticado) {
    return <Login aoEntrar={entrar} />;
  }

  // Montar cesta precisa de login mesmo com AUTH_MODE=admin: a cesta fica
  // salva no histórico e pertence a alguém.
  if (!sessao.autenticado) {
    return <Login aoEntrar={entrar} />;
  }

  async function sair() {
    await api.sair().catch(() => undefined);
    setSessao({ autenticado: false, usuario: null, authMode: sessao!.authMode });
  }

  return (
    <ProvedorCesta>
      <Logado sessao={sessao} aoSair={sair} />
    </ProvedorCesta>
  );
}
