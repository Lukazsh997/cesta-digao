import { useEffect, useState } from 'react';
import { api } from './api';
import { BarraInferior } from './componentes/BarraInferior';
import { Login } from './telas/Login';
import { Catalogo } from './telas/Catalogo';
import { Admin } from './telas/Admin';
import { EmBreve } from './telas/EmBreve';
import type { Aba, Sessao, Usuario } from './tipos';

export function App() {
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [aba, setAba] = useState<Aba>('catalogo');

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

  // Com AUTH_MODE=all nenhuma tela abre sem login. Com admin, só o cadastro exige.
  const precisaLogin = sessao.authMode === 'all' && !sessao.autenticado;

  if (precisaLogin) {
    return <Login aoEntrar={(usuario: Usuario) => setSessao({ ...sessao, autenticado: true, usuario })} />;
  }

  const ehAdmin = sessao.usuario?.papel === 'admin';

  if (aba === 'admin' && !ehAdmin) {
    return <Login aoEntrar={(usuario: Usuario) => setSessao({ ...sessao, autenticado: true, usuario })} />;
  }

  async function sair() {
    await api.sair().catch(() => undefined);
    setSessao({ autenticado: false, usuario: null, authMode: sessao!.authMode });
    setAba('catalogo');
  }

  return (
    <div className="app">
      <header className="topo">
        <h1>Cesta Digão</h1>
        {sessao.usuario ? (
          <span className="quem">
            {sessao.usuario.nome}{' '}
            <button
              type="button"
              onClick={sair}
              style={{
                background: 'none',
                border: 0,
                color: 'inherit',
                textDecoration: 'underline',
                cursor: 'pointer',
                font: 'inherit',
                padding: 0,
                minHeight: 0,
                width: 'auto',
              }}
            >
              sair
            </button>
          </span>
        ) : null}
      </header>

      <main className="conteudo">
        {aba === 'catalogo' && <Catalogo />}
        {aba === 'cesta' && (
          <EmBreve
            titulo="Cesta"
            descricao="A montagem da cesta, com carrinho, custos extras e cálculo do custo total, entra na Fase 2."
          />
        )}
        {aba === 'historico' && (
          <EmBreve
            titulo="Histórico"
            descricao="As cestas salvas, com reabrir e duplicar, entram na Fase 2."
          />
        )}
        {aba === 'admin' && ehAdmin && <Admin />}
      </main>

      <BarraInferior ativa={aba} aoTrocar={setAba} mostrarAdmin={Boolean(ehAdmin)} />
    </div>
  );
}
