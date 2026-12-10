#!/usr/bin/env bash
# Caixa dos Sonhos: abre o app no seu computador (http://localhost:4173)
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "O Node.js não está instalado. Baixe a versão LTS em https://nodejs.org e rode este arquivo de novo."
  exit 1
fi
exec node scripts/iniciar.mjs
