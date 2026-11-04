// Writes the Rework's card data (src/data/dcRwCards.ts) to docs/data/rework/cards.json in the spec's card data
// format (build spec §11): one record per design, with its back for Transform cards. Run: npx tsx tools/dc-rework/export.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import type { DcCard } from '../../src/types/dc'
import { RW_BACKSTORIES, RW_BACKS, RW_MAIN_DECK, RW_SOURCE_NAME, RW_SUPER_VILLAINS, rwCardOrNull } from '../../src/data/dcRwCards'

const SUB: Record<string, string> = { hero: 'Hero', villain: 'Villain', equipment: 'Equipment', superPower: 'Super Power', location: 'Location' }
const RARITY: Record<string, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', backstory: 'Backstory', superVillain: 'Super-Villain', starter: 'Starter', stack: 'Stack' }
const src = (c: DcCard) => { const s = c.rw!.source; return Array.isArray(s) ? s.map(x => RW_SOURCE_NAME[x]) : RW_SOURCE_NAME[s] }

function record(c: DcCard) {
  const r = c.rw!
  const lines = c.text.split('\n')
  const attack = lines.find(l => l.includes('Attack:'))
  const defend = lines.find(l => l.startsWith('Defend:'))
  const back = r.transform ? rwCardOrNull(r.transform.to)! : null
  return {
    id: c.id, name: c.name, ...(back ? { backName: back.name } : {}),
    source: src(c), subtype: SUB[c.type], cost: r.rarity === 'backstory' ? null : c.cost,
    pips: r.pips, ...(r.pipSource ? { pipSource: RW_SOURCE_NAME[r.pipSource] } : {}), ...(Array.isArray(r.source) && r.pips ? { hybridPip: true } : {}),
    vp: c.vp ?? (r.gameEnd === 'transformedOwned5' ? '1 VP for each transformed card you own (max 5)' : null),
    rarity: RARITY[r.rarity], copies: c.copies, keywords: r.keywords, text: c.text,
    ...(attack ? { attack: attack.replace(/^.*Attack: /, '') } : {}), ...(defend ? { defend: defend.replace(/^Defend: /, '') } : {}),
    ...(back ? { back: { id: back.id, name: back.name, subtype: SUB[back.type], source: src(back), vp: back.vp, keywords: back.rw!.keywords, text: back.text }, transformCost: r.transform!.cost } : {}),
    ...(c.firstAppearance ? { firstAppearance: c.firstAppearance } : c.superVillain ? { firstAppearance: null, starter: true } : {}),
    effect: { fx: r.fx, ...(r.ritual ? { ritual: r.ritual } : {}), ...(r.defend ? { defend: r.defend } : {}), ...(r.ongoing ? { ongoing: r.ongoing } : {}), ...(r.fa ? { fa: r.fa } : {}) },
  }
}

const out = {
  note: 'Generated from src/data/dcRwCards.ts by tools/dc-rework/export.ts; never edit by hand. Punch, Vulnerability, Kick and Weakness are the base set\'s.',
  counts: {
    mainDeckDesigns: RW_MAIN_DECK.length, mainDeckCards: RW_MAIN_DECK.reduce((n, c) => n + c.copies, 0),
    backstories: RW_BACKSTORIES.length, superVillains: RW_SUPER_VILLAINS.length, backs: RW_BACKS.length,
  },
  mainDeck: RW_MAIN_DECK.map(record), backstories: RW_BACKSTORIES.map(record), superVillains: RW_SUPER_VILLAINS.map(record),
  stacks: [
    { id: 'punch', name: 'Punch', source: 'Colourless', rarity: 'Starter', copies: '6 per player', text: '+1 Power.', vp: 0 },
    { id: 'vulnerability', name: 'Vulnerability', source: 'Colourless', rarity: 'Starter', copies: '2 per player', text: 'No effect.', vp: 0 },
    { id: 'kick', name: 'Kick', source: 'Colourless', rarity: 'Stack', copies: 16, cost: 3, text: '+2 Power.', vp: 1 },
    { id: 'weakness', name: 'Weakness', source: 'Colourless', rarity: 'Stack', copies: 20, text: 'No effect.', vp: -1 },
  ],
}
mkdirSync('docs/data/rework', { recursive: true })
writeFileSync('docs/data/rework/cards.json', JSON.stringify(out, null, 2) + '\n')
console.log('docs/data/rework/cards.json:', out.counts)
