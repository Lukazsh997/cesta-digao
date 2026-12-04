import { useEffect, useState } from 'react';

interface PromptInstalacao extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function ehIOS(): boolean {
  const ua = navigator.userAgent;
  // iPadOS 13+ se apresenta como Mac; o toque é o que o entrega.
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function jaInstalado(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    // Safari no iOS não implementa display-mode: standalone.
    (navigator as { standalone?: boolean }).standalone === true
  );
}

const CHAVE_DISPENSADO = 'instalar-dispensado';

/**
 * Android dispara beforeinstallprompt e ganha um botão.
 * iOS não dispara nada: resta a instrução de Compartilhar > Adicionar à Tela de Início.
 */
export function InstalarApp() {
  const [prompt, setPrompt] = useState<PromptInstalacao | null>(null);
  const [instalado, setInstalado] = useState(jaInstalado);
  const [dispensado, setDispensado] = useState(
    () => localStorage.getItem(CHAVE_DISPENSADO) === 'true',
  );

  useEffect(() => {
    function aoPoderInstalar(evento: Event) {
      evento.preventDefault();
      setPrompt(evento as PromptInstalacao);
    }
    function aoInstalar() {
      setInstalado(true);
      setPrompt(null);
    }

    window.addEventListener('beforeinstallprompt', aoPoderInstalar);
    window.addEventListener('appinstalled', aoInstalar);
    return () => {
      window.removeEventListener('beforeinstallprompt', aoPoderInstalar);
      window.removeEventListener('appinstalled', aoInstalar);
    };
  }, []);

  if (instalado || dispensado) return null;

  function dispensar() {
    localStorage.setItem(CHAVE_DISPENSADO, 'true');
    setDispensado(true);
  }

  async function instalar() {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  }

  if (prompt) {
    return (
      <div className="instalar">
        <strong>Instalar o app no celular</strong>
        <p className="fraco" style={{ margin: 0 }}>
          Fica na tela inicial e abre sem a barra do navegador.
        </p>
        <div className="linha">
          <button type="button" className="botao" onClick={instalar}>
            Instalar
          </button>
          <button type="button" className="botao secundario" onClick={dispensar}>
            Agora não
          </button>
        </div>
      </div>
    );
  }

  if (ehIOS()) {
    return (
      <div className="instalar">
        <strong>Instalar no iPhone ou iPad</strong>
        <ol>
          <li>Abra este endereço no Safari.</li>
          <li>
            Toque em Compartilhar, o quadrado com a seta para cima na barra de baixo.
          </li>
          <li>Role e escolha “Adicionar à Tela de Início”.</li>
          <li>Confirme em “Adicionar”.</li>
        </ol>
        <button type="button" className="botao secundario" onClick={dispensar}>
          Entendi
        </button>
      </div>
    );
  }

  return null;
}
