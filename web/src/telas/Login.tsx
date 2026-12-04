import { useState, type FormEvent } from 'react';
import { api, ErroApi } from '../api';
import type { Usuario } from '../tipos';

interface Props {
  aoEntrar: (usuario: Usuario) => void;
}

export function Login({ aoEntrar }: Props) {
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    setErro('');

    if (!login.trim() || !senha) {
      setErro('Preencha login e senha.');
      return;
    }

    setEnviando(true);
    try {
      const { usuario } = await api.entrar(login.trim(), senha);
      aoEntrar(usuario);
    } catch (falha) {
      setErro(falha instanceof ErroApi ? falha.message : 'Falha ao conectar com o servidor.');
      setSenha('');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="login">
      <div className="caixa">
        <h1>Cesta Digão</h1>
        <p className="fraco" style={{ marginTop: 0 }}>
          Montagem e precificação de cestas de café da manhã.
        </p>

        <form className="form" onSubmit={enviar}>
          {erro && (
            <p className="aviso erro" role="alert" style={{ margin: 0 }}>
              {erro}
            </p>
          )}

          <label>
            Login
            <input
              name="login"
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              required
            />
          </label>

          <label>
            Senha
            <input
              name="senha"
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <button type="submit" className="botao" disabled={enviando}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </div>
  );
}
