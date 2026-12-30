# Caixa dos Sonhos

PWA de escrita literária imersiva e criação de mundos. Offline-first (IndexedDB), instalável no PC e no Android.

## Rodar

Passo a passo para quem não programa: [COMO-RODAR.md](COMO-RODAR.md) (scripts de um clique para Windows e Mac/Linux).

```bash
npm install
npm run dev       # desenvolvimento em http://localhost:5173
npm run build     # gera dist/ (PWA com service worker)
npm run preview   # testa o build
```

Qualquer hospedagem estática serve o `dist/` (GitHub Pages, Netlify, Vercel, Cloudflare Pages). O build usa caminhos relativos, então funciona também em subpastas.

## Arquitetura

```
src/
  auth/            sessão, landing, modal de acesso (perfil local com senha / conta)
  components/      céu pintado com parallax (Sky), pílulas magnéticas, vidro, folhas laterais, ícones
  lib/
    db.ts          esquema Dexie (IndexedDB): todo registro tem id UUID, ownerId, createdAt, updatedAt, deletedAt
    repository.ts  padrão repositório: toda escrita grava o registro + outbox `changes` + histórico `activity`
    sync.ts        motor de sincronização com RemoteAdapter plugável (hoje: só local)
    vault.ts       senha com PBKDF2-SHA256 (310 mil iterações) via WebCrypto
    review.ts      revisão offline (ortografia comum PT-BR, pontuação, espaços, repetições, travessão)
    ai.ts          assistente: Revisão e Coautor (offline ou com o Claude, via chave da API guardada no aparelho)
    text.ts        HTML literário restrito, colar limpo, importação .docx (mammoth)
    zip.ts         ZIP mínimo para gerar EPUB sem dependências
  workspace/       shell do workspace, dock e registro dos 10 módulos (modules.tsx)
  modules/
    biblioteca/    estante + livro 3D (React Three Fiber) girável 360°
    universo/      personagens, relações, quadro branco (branco/), árvores (arvores/), linhas do tempo (tempo/), locais, objetos e criaturas, mapas, época e regras
    diagramacao/   paginação real (mede o texto), prévia do livro aberto, capa com lombada calculada, PDF e EPUB
    progresso/     metas, últimos 14 dias, capítulos, arcos narrativos, histórico
    manuscrito/    editor com formatação literária automática, capítulos, modo foco, importação .docx, assistente
    roteiro/       Enredo: quadros de cards e fios (tabela plots), cenas em etapas e mural de cortiça
    musica/        player flutuante global, arquivos locais (guardados no IndexedDB), Spotify, faixa por capítulo
    reservado/     posições 8, 9 e 10
```

### Adicionar um módulo novo (posições 8 a 10)

Em `src/workspace/modules.tsx`, troque `reserved: true` por `component: lazy(() => import('../modules/novo/Novo'))`. A rota (`#reservado-8`) e o lugar no dock já existem; para mudar o id da rota, faça isso antes de publicar para usuários.

### Ligar a nuvem

Implemente um `RemoteAdapter` (`push` e `pull`) e registre com `syncEngine.setAdapter(...)`. A outbox `changes` já guarda cada criação, edição e exclusão (exclusões são lógicas), e o merge é last-write-wins por `updatedAt`.

## Atalhos de escrita

- `- ` no início do parágrafo vira travessão de diálogo; `--` vira travessão.
- `***`, `#` ou `~` sozinhos numa linha viram quebra de cena com ornamento.
- Primeiro parágrafo e o que vem depois de uma quebra ficam sem recuo; capitular automática.
- Colar texto do Word ou da web vira parágrafos limpos.

## Livro de exemplo (prévia online)

`npm run build:preview-online` gera a prévia com um botão "Abrir o livro de exemplo", que cria um perfil com todas as ferramentas preenchidas. O app instalado (`npm run build`) não leva esses dados.
Texto em `exemplo/texto.ts`, fichas e mapas em `exemplo/conteudo.ts`. Para refazer o arquivo `exemplo/dados.json`: `node exemplo/gerar.mjs` (precisa de Playwright e ffmpeg).
