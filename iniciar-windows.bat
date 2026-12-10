@echo off
chcp 65001 >nul
title Caixa dos Sonhos
cd /d "%~dp0"
echo.
echo   Caixa dos Sonhos - abrindo no seu computador...
echo.
where node >nul 2>nul
if errorlevel 1 (
  echo   O Node.js nao esta instalado.
  echo   Baixe a versao LTS em https://nodejs.org , instale e rode este arquivo de novo.
  start https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules (
  echo   Primeira vez: instalando as dependencias, isso leva alguns minutos...
  call npm install
  if errorlevel 1 ( echo   Falha ao instalar. & pause & exit /b 1 )
)
echo   Preparando o app...
call npm run build
if errorlevel 1 ( echo   Falha ao montar o app. & pause & exit /b 1 )
echo.
echo   Pronto! O app abre em http://localhost:4173
echo   Deixe esta janela aberta enquanto usa. Para fechar, feche esta janela.
echo.
call npm run local
pause
