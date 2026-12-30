import react from '@vitejs/plugin-react'
import { cpSync } from 'node:fs'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// Caixa dos Sonhos — PWA offline-first.
// base './' permite servir o build em qualquer subcaminho (GitHub Pages, prévias, etc.).
export default defineConfig(({ mode }) => {
  // `vite build --mode artifact`: prévia sem service worker e com fontes do Google Fonts.
  const artifact = mode === 'artifact'
  return {
  base: './',
  resolve: artifact ? { alias: [{ find: /^(.*)\/styles\/fonts\.css$/, replacement: '$1/styles/fonts-web.css' }] } : undefined,
  plugins: [
    react(),
    // o livro de exemplo acompanha só a prévia online
    artifact && { name: 'livro-de-exemplo', closeBundle() { cpSync('exemplo/dados.json', 'dist-artifact/exemplo/dados.json') } },
    !artifact && VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['favicon.png', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Caixa dos Sonhos',
        short_name: 'Caixa dos Sonhos',
        description: 'Escrita literária imersiva e criação de mundos, 100% offline.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'any',
        background_color: '#16110e',
        theme_color: '#2a1d14',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2,webp}'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 1500,
    outDir: artifact ? 'dist-artifact' : 'dist',
  },
  }
})
