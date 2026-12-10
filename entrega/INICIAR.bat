@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Cesta Digao

echo.
echo   ======================================
echo     Cesta Digao
echo   ======================================
echo.

docker version >nul 2>&1
if errorlevel 1 (
  echo   O Docker Desktop nao esta rodando.
  echo.
  echo   Abra o Docker Desktop, espere o icone da baleia parar de
  echo   se mexer, e clique neste atalho de novo.
  echo.
  pause
  exit /b 1
)

docker image inspect cesta-digao:entrega >nul 2>&1
if errorlevel 1 (
  echo   Primeira vez aqui: instalando o sistema.
  echo   Demora uns dois minutos. Nao feche esta janela.
  echo.
  docker load -i imagem.tar.gz
  if errorlevel 1 (
    echo.
    echo   Nao consegui instalar. O arquivo imagem.tar.gz esta nesta pasta?
    echo.
    pause
    exit /b 1
  )
  echo.
)

echo   Ligando...
docker compose up -d
if errorlevel 1 (
  echo.
  echo   Nao consegui ligar.
  echo   Se a mensagem acima fala em "port is already allocated", a porta
  echo   3000 ja esta em uso. Avise quem te passou o sistema.
  echo.
  pause
  exit /b 1
)

echo.
echo   Pronto. Abrindo no navegador.
echo.
echo   Se nao abrir sozinho, entre em:  http://localhost:3000
echo.

timeout /t 4 >nul
start "" http://localhost:3000

echo   Pode fechar esta janela. O sistema continua ligado.
echo.
pause
