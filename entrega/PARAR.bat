@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Cesta Digao

echo.
echo   Desligando o Cesta Digao...
echo.

docker compose stop

echo.
echo   Desligado. Nada foi apagado: seus produtos e cestas continuam
echo   guardados. Clique em INICIAR para voltar.
echo.
pause
