// Builds design-system/dist for the claude.ai/design sync: the components as one ES module, their types, and the
// app's own compiled stylesheet with its fonts. Run `npm run build` first (the stylesheet comes from the app's build).
import { build } from 'esbuild'
import { execSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync, rmSync, mkdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..')
const dist = join(here, 'dist')
rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })

// The real screens (DuelScreen, ClocktowerScreen…) reach src/firebase.ts through the stats store. In the design
// bundle it's replaced by a stub: nothing a design renders may touch the real database, and initializeApp would
// throw on load without the app's keys (taking every card down with it).
const noFirebase = {
  name: 'no-firebase',
  setup(b) {
    b.onResolve({ filter: /^(\.\.?\/)+firebase$/ }, args => {
      const target = join(args.resolveDir, args.path)
      if (target !== join(root, 'src', 'firebase')) return undefined
      return { path: join(here, 'src', 'firebase-stub.ts') }
    })
  },
}

await build({
  entryPoints: [join(here, 'src/index.ts')],
  outfile: join(dist, 'index.js'),
  bundle: true, format: 'esm', target: 'es2020', jsx: 'automatic',
  external: ['react', 'react-dom', 'react/jsx-runtime'],
  plugins: [noFirebase],
  // Vite's import.meta.env, which esbuild doesn't provide. Assets under public/ (DC's 47 MB of card art) aren't
  // uploaded to the design project: the base URL is the live app, so a design loads them from there.
  define: {
    'import.meta.env.BASE_URL': JSON.stringify('https://botc-controller.vercel.app/'),
    'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.MODE': '"production"',
  },
  logLevel: 'warning',
})

// tokens.ts's `T` is too large for the compiler to write out (TS7056); it is re-exported with an explicit type in
// src/index.ts, so that one error is expected. Anything else fails the build.
try { execSync('npx tsc -p design-system/tsconfig.json', { cwd: root, encoding: 'utf8', stdio: 'pipe' }) }
catch (err) {
  const other = String(err.stdout).split(/\r?\n/).filter(l => /error TS/.test(l) && !/tokens\.ts.*TS7056/.test(l))
  if (other.length) { console.error(other.join('\n')); process.exit(1) }
}

// the app's stylesheet (Tailwind's utilities as the app uses them, the design system's CSS and motion), newest build
const assets = join(root, 'dist', 'assets')
let css
try {
  css = readdirSync(assets).filter(f => /^index-.*\.css$/.test(f))
    .map(f => join(assets, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
} catch { /* no build yet */ }
if (!css) { console.error('No dist/assets/index-*.css: run `npm run build` first.'); process.exit(1) }

// the fonts are served by Google Fonts, exactly as index.html loads them
const html = readFileSync(join(root, 'index.html'), 'utf8')
const fonts = html.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)?.[1]
if (!fonts) { console.error('No Google Fonts link found in index.html.'); process.exit(1) }
// Design's token check wants every custom property typed with a `/* @kind … */` comment, and the minified build
// keeps no comments, so they are added here. Every one is `other`: the app's own are motion (--pg-dur-*,
// --pg-ease-*, --pg-at-*, game motion) and the rest are Tailwind's internals (--tw-*), which it composes per element
// and so must stay where Tailwind sets them, not move to :root.
const isColor = v => /^\s*(#|rgba?\(|hsla?\(|oklch\(|color-mix\()/i.test(v)
const typed = readFileSync(css, 'utf8').replace(/([{;]\s*)(--[\w-]+\s*:)([^;{}]*)/g,
  (m, pre, decl, val) => isColor(val) ? m : `${pre}${decl}${val} /* @kind other */`)
writeFileSync(join(dist, 'styles.css'), `@import url("${fonts.replace(/&amp;/g, '&')}");\n` + typed)
console.log('design-system/dist built: index.js, types, styles.css')
