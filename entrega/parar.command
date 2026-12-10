#!/bin/bash
# Mac e Linux. No Mac, clique duas vezes neste arquivo.
cd "$(dirname "$0")" || exit 1

echo
echo "  Desligando o Cesta Digão..."
echo

docker compose stop

echo
echo "  Desligado. Nada foi apagado: seus produtos e cestas continuam"
echo "  guardados. Clique em iniciar para voltar."
echo
