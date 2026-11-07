// Builds the War of Light artifact (the set, its decks, keywords, balance and every card) from src/data/dcWolCards.ts:
//   node tools/wol/build.mjs [out.html]      (default A:/claude-work/wol-artifact/war-of-light.html)
// The page is tools/wol/page.html with the data in place of __DATA__.
/* global console, process, URL */
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const out = process.argv[2] ?? 'A:/claude-work/wol-artifact/war-of-light.html'
const s = await createServer({ root: 'A:/BloodOnTheClocktower', configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const { WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_HEROES, WL_BACKS, WL_COLOURS } = await s.ssrLoadModule('/src/data/dcWolCards.ts')
await s.close()

const keywords = c => {
  const k = []
  const w = c.wl ?? {}
  if (w.madness) k.push('Madness')
  if (c.rise) k.push('Rise')
  if (w.fallen) k.push('Fallen')
  if (w.reborn) k.push('Reborn')
  if (/Tide \d/.test(c.text)) k.push('Tide')
  if (/Threshold/.test(c.text)) k.push('Threshold')
  if (/[Ss]urveil/.test(c.text)) k.push('Surveil')
  if (w.linger) k.push('Linger')
  return k
}
const card = c => ({
  id: c.id, name: c.name, type: c.type, cost: c.cost, vp: c.vp, copies: c.copies, text: c.text, colour: c.wl?.colour,
  attack: !!c.attack, defense: !!c.defense, ongoing: !!c.ongoing || c.type === 'location', role: c.wl?.role ?? [], keywords: keywords(c),
  fa: c.firstAppearance || '', blFront: c.blFront || '', blBack: c.blBack || '', endVp: c.vp === null,
})
const data = {
  colours: WL_COLOURS,
  cards: WL_MAIN_DECK.map(card),
  backs: WL_BACKS.map(card),
  villains: WL_SUPER_VILLAINS.map(card),
  heroes: WL_HEROES.map(h => ({ id: h.id, name: h.name, text: h.text, colour: h.wl.colour })),
}
const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c'))
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, page)
console.log('wrote', out, (page.length / 1024).toFixed(0) + ' KB', data.cards.length, 'designs')
