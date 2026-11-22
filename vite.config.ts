import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'child_process'

function git(cmd: string, fallback: string) {
  try { return execSync(cmd, { encoding: 'utf8' }).trim() } catch { return fallback }
}

// VERCEL_GIT_COMMIT_SHA is set by Vercel at build time; fall back to local git
const rawHash   = process.env.VERCEL_GIT_COMMIT_SHA ?? git('git rev-parse HEAD', '0000000')
const buildHash = rawHash.slice(0, 7)
const now       = new Date()
const buildDate = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) // "19 Jun"

// What came in, for the "Updated" toast: the commit's first line (a merged PR: its title, the line after
// "Merge pull request …"), cut to one short line. Vercel sets VERCEL_GIT_COMMIT_MESSAGE; else local git.
function noteOf(message: string) {
  const lines = message.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  const line = (/^Merge (pull request|branch)/.test(lines[0] ?? '') ? lines[1] : lines[0]) ?? ''
  return line.length > 60 ? line.slice(0, 57).trimEnd() + '…' : line
}
const buildNote = noteOf(process.env.VERCEL_GIT_COMMIT_MESSAGE ?? git('git log -1 --format=%B', ''))

export default defineConfig({
  define: {
    __BUILD_HASH__: JSON.stringify(buildHash),
    __BUILD_DATE__: JSON.stringify(buildDate),
    __BUILD_NOTE__: JSON.stringify(buildNote),
  },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': a new version waits until the app says so and reloads into it (src/appUpdate.tsx)
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'BotC',
        short_name: 'BotC',
        description: 'Party and board games, one phone per player: Blood on the Clocktower, Skull, Spyfall and more',
        theme_color: '#2E2924',
        background_color: '#2E2924',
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
        // recorded instruments (public/audio/<game>/…) are never precached: each game fetches its own when it opens,
        // and the CacheFirst rule below keeps them (the file names carry a content hash, so they never go stale)
        globIgnores: ['**/audio/**'],
        // the main bundle holds every game and passed the default 2 MiB (#228); under the limit, the app still works offline
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.firebaseio\.com\/.*/i,
            handler: 'NetworkOnly'
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/audio/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'pg-audio-v1',
              expiration: { maxEntries: 600, maxAgeSeconds: 365 * 24 * 3600 },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ]
})
