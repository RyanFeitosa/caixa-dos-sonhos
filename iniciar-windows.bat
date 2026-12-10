@echo off
chcp 65001 >nul
title Caixa dos Sonhos
cd /d "%~dp0"
echo.
echo   Caixa dos Sonhos - abrindo no seu computador...
echo.
set "PASTA=%~dp0"
if /i not "%PASTA:\Temp\=%"=="%PASTA%" (
  echo   Parece que voce abriu este arquivo de dentro do .zip.
  echo   Extraia a pasta primeiro ^(botao direito no zip, "Extrair tudo"^)
  echo   e abra o iniciar-windows.bat da pasta extraida. Assim a instalacao
  echo   acontece so uma vez.
  pause
  exit /b 1
)
where node >nul 2>nul
if errorlevel 1 (
  echo   O Node.js nao esta instalado.
  echo   Baixe a versao LTS em https://nodejs.org , instale e rode este arquivo de novo.
  start https://nodejs.org
  pause
  exit /b 1
)
node scripts\iniciar.mjs
pause
