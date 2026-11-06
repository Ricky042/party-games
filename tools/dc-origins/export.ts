// Writes DC Origins' cards to docs/data/origins/cards.json, for Claude Design and for reading: every card's text, type,
// archetype and role. Generated; never edit the JSON. Run: npx tsx tools/dc-origins/export.ts
import { writeFileSync } from 'node:fs'
import {
  OR_ARCH_NAME, OR_HEROES, OR_MAIN_DECK, OR_ORIGINS, OR_STACKS, OR_SUPER_VILLAINS, OR_UNKNOWN_ORIGIN,
} from '../../src/data/dcOriginsCards'
import type { OrCard } from '../../src/data/dcOriginsCards'

const row = (c: OrCard) => ({
  id: c.id, name: c.name, type: c.or.type2 ? [c.type, c.or.type2] : c.type, cost: c.cost, vp: c.vp, copies: c.copies,
  archetype: OR_ARCH_NAME[c.or.arch], role: c.or.role, keywords: c.or.keywords, text: c.text,
  ...(c.defense ? { defense: true } : {}), ...(c.attack ? { attack: true } : {}),
  ...(c.firstAppearance ? { firstAppearance: c.firstAppearance } : {}),
})

const out = {
  mainDeck: OR_MAIN_DECK.map(row),
  mainDeckCards: OR_MAIN_DECK.reduce((n, c) => n + c.copies, 0),
  unknownOrigin: row(OR_UNKNOWN_ORIGIN),
  origins: OR_ORIGINS.map(row),
  stacks: OR_STACKS.map(row),
  superVillains: OR_SUPER_VILLAINS.map(row),
  heroes: OR_HEROES.map(h => ({ id: h.id, name: h.name, archetype: OR_ARCH_NAME[h.arch], ability: h.text, scoring: h.scoring })),
}
writeFileSync('docs/data/origins/cards.json', JSON.stringify(out, null, 2) + '\n')
console.log(`${out.mainDeck.length} designs, ${out.mainDeckCards} main-deck cards`)
