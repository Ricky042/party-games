import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'child_process'
import { readdirSync, readFileSync, statSync } from 'fs'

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

// Dev server only (decision 480): the newest War of Light self-play champion's weights, to play it on the LAN before it
// ships (a build plays src/data/ml/). Newest: the training run (sim-out/ml/ppo<n>) whose best.json was written last. A
// champion of another feature version than the shipped one is passed over: this code can't play it.
const featureVersion = (manifest: string) => (JSON.parse(readFileSync(manifest, 'utf8')) as { featureVersion: number }).featureVersion
function championRuns(): string[] {
  let names: string[] = []
  try { names = readdirSync('sim-out/ml').filter(n => /^ppo\d+$/.test(n)) } catch { return [] }
  return names
    .flatMap(run => { try { return [{ run, at: statSync(`sim-out/ml/${run}/best.json`).mtimeMs }] } catch { return [] } })
    .sort((a, b) => b.at - a.at)
    .map(x => x.run)
}
const champion = (): Plugin => ({
  name: 'pg-champion',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/__ml/champion', (_req, res) => {
      for (const run of championRuns()) {
        try {
          const { name } = JSON.parse(readFileSync(`sim-out/ml/${run}/best.json`, 'utf8')) as { name: string }
          if (featureVersion(`sim-out/ml/${run}/champions/${name}/manifest.json`) !== featureVersion('src/data/ml/wolChampion.json')) continue
          const weights = readFileSync(`sim-out/ml/${run}/champions/${name}/weights.bin`)
          res.setHeader('content-type', 'application/octet-stream')
          res.setHeader('cache-control', 'no-store')
          res.setHeader('x-champion', `${run} ${name}`)
          res.end(weights)
          return
        } catch { /* its champion can't be read just now */ }
      }
      res.statusCode = 404
      res.end()
    })
  },
})

export default defineConfig({
  define: {
    __BUILD_HASH__: JSON.stringify(buildHash),
    __BUILD_DATE__: JSON.stringify(buildDate),
    __BUILD_NOTE__: JSON.stringify(buildNote),
  },
  // training writes thousands of files under sim-out: watched, they once grew the dev server to 36 GB and starved the
  // run of memory (the champion plugin reads them on request, so it needs no watch)
  server: { watch: { ignored: ['**/sim-out/**'] } },
  plugins: [
    react(),
    champion(),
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
            // the War of Light champion's weights (content-hashed name): fetched by the first room that seats it
            urlPattern: ({ url }) => url.pathname.startsWith('/assets/') && url.pathname.endsWith('.bin'),
            handler: 'CacheFirst',
            options: { cacheName: 'pg-ml-v1', expiration: { maxEntries: 2 }, cacheableResponse: { statuses: [200] } }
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
