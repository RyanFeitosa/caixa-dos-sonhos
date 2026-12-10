#!/usr/bin/env bash
# Caixa dos Sonhos: abre o app no seu computador (http://localhost:4173)
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "O Node.js não está instalado. Baixe a versão LTS em https://nodejs.org e rode este arquivo de novo."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "Primeira vez: instalando as dependências, isso leva alguns minutos..."
  npm install
fi
echo "Preparando o app..."
npm run build
echo
echo "Pronto! O app abre em http://localhost:4173 (deixe este terminal aberto; Ctrl+C fecha)."
npm run local
