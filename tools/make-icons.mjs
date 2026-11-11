// Draws the app icons (PNGs) from public/icon.svg. Runs before every dev start and build,
// so editing icon.svg is all it takes to change the icon everywhere.
import { Resvg } from '@resvg/resvg-js'
import { readFileSync, writeFileSync } from 'node:fs'

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url))
const sizes = { 'icon-192.png': 192, 'icon-512.png': 512, 'apple-touch-icon.png': 180 }

for (const [file, size] of Object.entries(sizes)) {
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng()
  writeFileSync(new URL(`../public/${file}`, import.meta.url), png)
}
console.log('icons drawn from public/icon.svg')
