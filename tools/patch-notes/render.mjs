// Renders a patch's slides to 1080 × 1350 PNGs from its JSON (see template.html for the fields).
//
//   node tools/patch-notes/render.mjs <patch.json> <out-dir>
//
// Playwright comes from the scratch install in A:\claude-work\pw (never installed in the repo). Reports any slide
// whose content runs past its bottom edge, so the notes can be trimmed.
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

const require = createRequire('A:/claude-work/pw/package.json')
process.env.PLAYWRIGHT_BROWSERS_PATH ||= 'A:/claude-work/ms-playwright'
const { chromium } = require('playwright')

const [jsonPath, outDir, style] = process.argv.slice(2)
if (!jsonPath || !outDir) { console.error('usage: render.mjs <patch.json> <out-dir>'); process.exit(1) }
const patch = JSON.parse(readFileSync(jsonPath, 'utf8'))
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'))
mkdirSync(outDir, { recursive: true })

const b = await chromium.launch()
const p = await b.newPage({ viewport: { width: 1080, height: 1400 } })
const errs = []; p.on('pageerror', e => errs.push(e.message))
await p.addInitScript(data => { window.PATCH = data }, patch)
await p.goto('file:///' + path.join(here, style === 'bold' ? 'template-bold.html' : 'template.html').replace(/\\/g, '/'), { waitUntil: 'networkidle' })
await p.evaluate(() => document.fonts.ready)
const slides = p.locator('.slide')
const n = await slides.count()
const base = (patch.file || patch.title || 'patch').replace(/[^\w\- ]+/g, '').trim()
for (let i = 0; i < n; i++) {
  const el = slides.nth(i)
  const over = await el.evaluate(s => [...s.querySelectorAll('*')].filter(c => c.getBoundingClientRect().bottom > s.getBoundingClientRect().bottom + 1).length)
  if (over) console.log(`slide ${i + 1} overflows (${over} elements): trim it`)
  const file = path.join(outDir, `${base}${style === 'bold' ? ' bold' : ''} ${i + 1} of ${n}.png`)
  await el.screenshot({ path: file })
  console.log(file)
}
if (errs.length) console.log('page errors:', errs)
await b.close()
