import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'child_process'

function git(cmd: string, fallback: string) {
  try { return execSync(cmd, { encoding: 'utf8' }).trim() } catch { return fallback }
}
const buildNumber = git('git rev-list --count HEAD', '0')
const buildHash   = git('git rev-parse --short HEAD', '???????')

export default defineConfig({
  define: {
    __BUILD_NUMBER__: JSON.stringify(buildNumber),
    __BUILD_HASH__:   JSON.stringify(buildHash),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Blood on the Clocktower',
        short_name: 'BotC',
        description: 'Automated Blood on the Clocktower – Trouble Brewing',
        theme_color: '#0a0614',
        background_color: '#0a0614',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.firebaseio\.com\/.*/i,
            handler: 'NetworkOnly'
          }
        ]
      }
    })
  ]
})
