import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages는 별도 공개 저장소(drive-english-app)의 프로젝트 페이지로 서빙된다.
// 로컬 개발·다른 호스팅(Netlify 등)은 루트('/')를 그대로 쓰도록 CI에서만 지정한다.
const base = process.env.DEPLOY_TARGET === 'gh-pages' ? '/drive-english-app/' : '/'

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/icon-192.png', 'icons/icon-512.png'],
      manifest: {
        name: '운전 중 영어회화',
        short_name: 'Drive English',
        description: '운전 중 손 안 대고 쓰는 영어회화 연습 앱',
        theme_color: '#0f172a',
        background_color: '#0f172a',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // API 호출은 실시간이어야 하므로 캐싱하지 않고, 앱 셸만 캐싱한다.
        navigateFallbackDenylist: [/^\/api\//]
      }
    })
  ]
})
