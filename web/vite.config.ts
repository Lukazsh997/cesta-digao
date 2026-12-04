import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const API = 'http://localhost:3000';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icones/apple-touch-icon.png', 'icones/favicon.png'],
      manifest: {
        name: 'Cesta Digão',
        short_name: 'Cesta',
        description: 'Cadastro de produtos e montagem de cestas de café da manhã',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#faf7f2',
        theme_color: '#8a5a2b',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          // Sem o maskable o Android desenha o ícone dentro de um quadrado branco.
          {
            src: 'icones/icone-512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Splash do iOS: o próprio iOS baixa a do aparelho ao instalar na tela
        // inicial. Pré-carregar as 20 seria baixar 200 KB que ninguém usa.
        globIgnores: ['**/splash/**'],
        // O service worker não pode responder por /api nem por /uploads:
        // navegação cai no index.html, o resto segue as regras abaixo.
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//],
        runtimeCaching: [
          {
            // Catálogo abre instantâneo e revalida em segundo plano.
            urlPattern: ({ url }) => url.pathname.startsWith('/api/produtos'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'api-produtos',
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/categorias'),
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'api-categorias',
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Histórico: rede primeiro, porque ele muda a cada cesta salva; a
            // cópia só entra sem internet. Vale para a lista e para cada cesta
            // já aberta neste aparelho. Os dados são de quem está logado: o
            // cache é apagado ao sair (CACHES_DO_USUARIO em src/offline.ts).
            urlPattern: ({ url }) => url.pathname.startsWith('/api/cestas'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cestas',
              // Rede ruim, não só ausente: depois de 4 s mostra a cópia.
              networkTimeoutSeconds: 4,
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Fotos são imutáveis: o nome muda a cada upload.
            urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'fotos-produtos',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    proxy: {
      '/api': { target: API, changeOrigin: true },
      '/uploads': { target: API, changeOrigin: true },
    },
  },
});
