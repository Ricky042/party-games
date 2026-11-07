/* global console */
import { createServer } from 'vite'
const s = await createServer({ root: 'A:/BloodOnTheClocktower', configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const { WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_HEROES } = await s.ssrLoadModule('/src/data/dcWolCards.ts')
const by = {}
for (const c of WL_MAIN_DECK) {
  const k = c.wl.colour; const b = by[k] ??= { designs: 0, copies: 0, loc: 0, atk: 0, def: 0, ong: 0, vp: 0, en: 0, pay: 0, types: {} }
  b.designs++; b.copies += c.copies; if (c.type === 'location') b.loc++; if (c.attack) b.atk++; if (c.defense) b.def++; if (c.ongoing || c.wl.use) b.ong++; if (c.wl.vp) b.vp++
  if (c.wl.role?.includes('enabler')) b.en += c.copies; if (c.wl.role?.includes('payoff')) b.pay += c.copies; b.types[c.type] = (b.types[c.type] ?? 0) + 1
}
for (const [k, b] of Object.entries(by)) console.log(k.padEnd(7), JSON.stringify(b))
console.log('main designs', WL_MAIN_DECK.length, 'copies', WL_MAIN_DECK.reduce((n, c) => n + c.copies, 0), 'SV', WL_SUPER_VILLAINS.length, 'heroes', WL_HEROES.length)
await s.close()
