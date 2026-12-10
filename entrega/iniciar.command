#!/bin/bash
# Mac e Linux. No Mac, clique duas vezes neste arquivo.
cd "$(dirname "$0")" || exit 1

echo
echo "  ======================================"
echo "    Cesta Digão"
echo "  ======================================"
echo

if ! docker version >/dev/null 2>&1; then
  echo "  O Docker Desktop não está rodando."
  echo
  echo "  Abra o Docker Desktop, espere o ícone da baleia parar de"
  echo "  se mexer, e clique neste atalho de novo."
  echo
  read -r -p "  Pressione Enter para fechar." _
  exit 1
fi

if ! docker image inspect cesta-digao:entrega >/dev/null 2>&1; then
  echo "  Primeira vez aqui: instalando o sistema."
  echo "  Demora uns dois minutos. Não feche esta janela."
  echo
  if ! docker load -i imagem.tar.gz; then
    echo
    echo "  Não consegui instalar. O arquivo imagem.tar.gz está nesta pasta?"
    read -r -p "  Pressione Enter para fechar." _
    exit 1
  fi
  echo
fi

echo "  Ligando..."
if ! docker compose up -d; then
  echo
  echo "  Não consegui ligar."
  echo "  Se a mensagem acima fala em \"port is already allocated\", a porta"
  echo "  3000 já está em uso. Avise quem te passou o sistema."
  read -r -p "  Pressione Enter para fechar." _
  exit 1
fi

echo
echo "  Pronto. Abrindo no navegador."
echo
echo "  Se não abrir sozinho, entre em:  http://localhost:3000"
echo

sleep 4
if command -v open >/dev/null 2>&1; then
  open http://localhost:3000
elif command -v xdg-open >/dev/null 2>&1; then
  xdg-open http://localhost:3000
fi

echo "  Pode fechar esta janela. O sistema continua ligado."
echo
