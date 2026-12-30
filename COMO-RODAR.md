# Como rodar a Caixa dos Sonhos no seu computador

Funciona em Windows, Mac e Linux, sem internet depois da primeira instalação.

## 1. Instale o Node.js (só uma vez)

Baixe a versão **LTS** em https://nodejs.org e instale com as opções padrão.

## 2. Baixe o código

No GitHub, clique em **Code → Download ZIP** e descompacte numa pasta (ou use `git clone`).

## 3. Abra o app

- **Windows:** extraia o .zip numa pasta (botão direito → "Extrair tudo") e dê dois cliques em `iniciar-windows.bat` dentro da pasta extraída.

A instalação das dependências acontece só na primeira vez (ou quando o app for atualizado). Nas próximas vezes ele abre direto; só remonta o app se algum arquivo mudou.
- **Mac/Linux:** no terminal, dentro da pasta, rode `./iniciar-mac-linux.sh`.

Na primeira vez ele instala as dependências (alguns minutos). Depois o navegador abre sozinho em **http://localhost:4173**. Deixe a janela preta aberta enquanto usa.

Para abrir sem os scripts:

```bash
npm install      # só na primeira vez
npm run build
npm run local    # abre http://localhost:4173
```

Se a instalação ficar incompleta (erro "Cannot find native binding"), o script percebe e reinstala sozinho.

Para gerar o .zip do código, use `npm run zip`: ele leva só o que está no Git, sem `node_modules`. Copiar a pasta inteira para outro computador leva junto as dependências do sistema errado.

## Instalar como aplicativo

Com o app aberto no Chrome ou Edge, clique no ícone de instalar na barra de endereço (ou menu ⋮ → **Instalar Caixa dos Sonhos**). Ele vira um app com ícone próprio e abre mesmo com a janela do script fechada e sem internet.

## Bom saber

- **Seus textos ficam no navegador**, dentro deste endereço (`localhost:4173`). Use sempre o mesmo navegador e a mesma porta; outro navegador começa uma Caixa vazia.
- **Limpar os dados do site** no navegador apaga a Caixa. O backup automático chega numa próxima etapa.
- **PDF de gráfica e EPUB** funcionam aqui: o PDF abre a janela de impressão (escolha "Salvar como PDF" e margens "Nenhuma").
- **Modo de desenvolvimento** (para mexer no código, recarrega a cada alteração): `npm run dev` → http://localhost:5173. Nesse modo o funcionamento offline fica desligado.
- **Abrir no celular pela mesma rede Wi-Fi:** `npm run local:rede` mostra um endereço `http://192.168…`. Dá para usar, mas o modo offline e a instalação só funcionam em `localhost` ou num endereço `https`.
