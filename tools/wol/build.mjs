// Builds the War of Light artifact (the set, its decks, keywords, balance and every card) from src/data/dcWolCards.ts:
//   node tools/wol/build.mjs [out.html]      (default A:/claude-work/wol-artifact/war-of-light.html)
// The page is tools/wol/page.html with the data in place of __DATA__.
/* global console, process, URL */
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const out = process.argv[2] ?? 'A:/claude-work/wol-artifact/war-of-light.html'
const s = await createServer({ root: 'A:/BloodOnTheClocktower', configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const { WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_HEROES, WL_BACKS, WL_COLOURS, WL_COMMANDERS, WL_CHARGE, WL_SV_IN_GAME } = await s.ssrLoadModule('/src/data/dcWolCards.ts')
// each card's picture (the app's own, public/dc-art/<file>.webp), published beside the page as art/<file>.webp
const { artFile } = await s.ssrLoadModule('/src/components/dc/artAliases.ts')
const { REWORK_TITLE, REWORK_LEDE, REWORK_PRINCIPLES, REWORK_BLACK, REWORK_BLACK_COMMANDERS } = await import('./rework-black.mjs')
const arts = new Set()
const art = id => { const a = artFile(id); if (a) arts.add(a); return a ?? '' }
await s.close()

function keywords(c) {
  const k = []
  const w = c.wl ?? {}
  if (w.madness) k.push('Madness')
  if (c.rise) k.push('Rise')
  if (w.fallen) k.push('Fallen')
  if (w.reborn) k.push('Reborn')
  if (/Tide \d/.test(c.text)) k.push('Tide')
  if (/Delirium/.test(c.text)) k.push('Delirium')
  if (/[Ss]urveil/.test(c.text)) k.push('Surveil')
  return k
}
// What each card does and wants, read from its rules data (not its text), for the saturation table. Each id is a row.
const THEMES = [
  ['Keywords', [['k:Madness', 'Madness'], ['k:Rise', 'Rise'], ['k:Fallen', 'Fallen'], ['k:Reborn', 'Reborn'], ['k:Surveil', 'Surveil'], ['k:Tide', 'Tide'], ['k:Delirium', 'Delirium']]],
  ['Wants', [
    ['w:discarded', 'Wants to be discarded (Madness)'], ['w:discarding', 'Pays off discarding from your hand'],
    ['w:destroyed', 'Wants to be destroyed (Fallen, Black Lantern fronts)'], ['w:destroying', 'Pays off destroying your cards'],
    ['w:pilePlay', 'Pays off playing from your pile'], ['w:returned', 'Wants to come back from the Crypt (Reborn)'],
    ['w:crypt', 'Pays off a full Crypt or cards coming back'], ['w:milled', 'Pays off cards into your pile this turn (Tide)'],
    ['w:pile', 'Pays off what\u2019s in your pile (Delirium, card types)'], ['w:types', 'Pays off card types (typal)'],
    ['w:handEmpty', 'Pays off an empty hand'], ['w:two', 'Pays off discarding two or more'],
  ]],
  ['Does', [
    ['d:power', 'Gives Power'], ['d:draw', 'Draws cards'], ['d:discard', 'Discards from your hand (Rise’s cost too)'],
    ['d:mill', 'Mills your deck into your pile'], ['d:surveil', 'Surveils'], ['d:destroy', 'Destroys your own cards'],
    ['d:pilePlay', 'Plays cards from your pile (Rise too)'], ['d:takePile', 'Takes cards back from your pile'],
    ['d:fromCrypt', 'Brings cards back from a Crypt'], ['d:gain', 'Gains cards or Kicks'], ['d:toTop', 'Puts cards on top of your deck'],
    ['d:discount', 'Makes Super-Villains cheaper'],
  ]],
  ['Against foes', [
    ['f:discard', 'Makes foes discard'], ['f:mill', 'Mills foes’ decks'], ['f:weakness', 'Gives Weaknesses'],
    ['f:destroy', 'Destroys foes’ cards (hand, deck)'], ['f:ongoing', 'Removes Ongoing cards or Locations'], ['f:steal', 'Takes or plays foes’ cards'],
    ['f:starter', 'Puts starters on foes’ decks'],
  ]],
  ['Frames', [['t:attack', 'Attacks'], ['t:defense', 'Defenses'], ['t:ongoing', 'Ongoing cards'], ['t:location', 'Locations'], ['t:endVp', 'VP at the end of the game']]],
]
const FOE = { discardRandom: 'f:discard', mill: 'f:mill', weakness: 'f:weakness', weaknessPerOngoing: 'f:weakness', destroyTopIfCost: 'f:destroy', destroyRandomHand: 'f:destroy',
  destroyHighest: 'f:destroy', destroyOngoing: 'f:ongoing', destroyRandomOngoing: 'f:ongoing', bounceOngoing: 'f:ongoing', stealDiscard: 'f:steal', playTop: 'f:steal', topdeckStarter: 'f:starter' }
const SELF = { power: 'd:power', draw: 'd:draw', discard: 'd:discard', mill: 'd:mill', surveil: 'd:surveil', destroy: 'd:destroy', destroySelf: 'd:destroy', gain: 'd:gain', kick: 'd:gain',
  toTop: 'd:toTop', svDiscount: 'd:discount', destroyInPlay: 'f:ongoing' }
const MEM = { madness: 'w:discarding', discHand: 'w:discarding', pilePlay: 'w:pilePlay', rose: 'w:pilePlay', destroyed: 'w:destroying', reborn: 'w:crypt', milled: 'w:milled' }
const COND = c => c.tide ? 'w:milled' : c.delirium ? 'w:pile' : c.mem === 'discHand' && c.min >= 2 ? 'w:two' : c.handEmpty ? 'w:handEmpty' : c.played || c.playedTypes ? 'w:types' : c.cryptMin ? 'w:crypt' : c.mem ? MEM[c.mem] : null
const COUNT = p => !p ? null : p.of === 'mem' ? MEM[p.key] : p.of === 'crypt' ? 'w:crypt' : p.of === 'playedTypes' ? 'w:types' : p.of === 'tide' ? 'w:milled' : ['pileType', 'pileTypes'].includes(p.of) ? 'w:pile' : null
const WHEN = { discard: 'w:discarding', madness: 'w:discarding', destroyed: 'w:destroying', reborn: 'w:crypt', mill: 'w:milled', surveil: 'w:milled', pilePlay: 'w:pilePlay', rise: 'w:pilePlay',
  typesPlayed3: 'w:types', playHero: 'w:types', playVillain: 'w:types' }
const VPW = { madness: 'w:discarding', rise: 'w:pilePlay', fallen: 'w:destroying', reborn: 'w:crypt', tide: 'w:milled', delirium: 'w:pile', locations: 'w:types', types: 'w:types' }
function themesOf(c) {
  const t = new Set()
  const add = x => { if (x) t.add(x) }
  const foe = ops => { for (const o of ops ?? []) add(FOE[o.k]) }
  const walk = ops => {
    for (const o of ops ?? []) {
      add(SELF[o.k])
      if (o.k === 'power') add(COUNT(o.per))
      if (o.k === 'take') add(o.from === 'pile' ? 'd:takePile' : 'd:fromCrypt')
      if (o.k === 'play') { add(o.from === 'pile' ? 'd:pilePlay' : 'd:fromCrypt'); if (o.after === 'destroy') add('d:destroy') }
      if (o.k === 'attack' || o.k === 'eachFoe') foe(o.foe)
      if (o.k === 'if') { add(COND(o.c)); walk(o.else) }
      if (o.then) walk(o.then)
    }
  }
  const w = c.wl ?? {}
  walk(w.fx); walk(w.madness); walk(w.fallen); walk(w.reborn); walk(w.defend); foe(w.fa)
  for (const tr of [...(w.on ?? []), ...(w.pile ?? [])]) { add(WHEN[tr.when]); walk(tr.ops) }
  if (w.use) {
    const k = w.use.cost.k
    add(k === 'discard' ? 'd:discard' : k === 'destroyHand' || k === 'destroyPile' || k === 'self' ? 'd:destroy' : k === 'topFromHand' ? 'd:toTop' : null)
    walk(w.use.ops)
  }
  if (w.madness) add('w:discarded')
  if (w.fallen || c.blBack) add('w:destroyed')
  if (w.reborn) add('w:returned')
  if (w.vp) add(VPW[w.vp])
  if (c.rise) { add('d:pilePlay'); if (!w.riseFree) add('d:discard') }
  for (const k of keywords(c)) add('k:' + k)
  if (c.attack) add('t:attack')
  if (c.defense) add('t:defense')
  if (c.ongoing) add('t:ongoing')
  if (c.type === 'location') add('t:location')
  if (c.vp === null) add('t:endVp')
  return [...t]
}
const card = c => ({
  id: c.id, name: c.name, type: c.type, cost: c.cost, vp: c.vp, copies: c.copies, text: c.text, colour: c.wl?.colour,
  attack: !!c.attack, defense: !!c.defense, ongoing: !!c.ongoing || c.type === 'location', role: c.wl?.role ?? [], keywords: keywords(c),
  fa: c.firstAppearance || '', themes: themesOf(c), blFront: c.blFront || '', blBack: c.blBack || '', endVp: c.vp === null, art: art(c.id),
})
const data = {
  colours: WL_COLOURS,
  cards: WL_MAIN_DECK.map(card),
  backs: WL_BACKS.map(card),
  villains: WL_SUPER_VILLAINS.map(card),
  heroes: WL_HEROES.map(h => { const c = WL_COMMANDERS.find(x => x.id === h.cmd); return { art: art(h.id) || art(h.cmd), id: h.id, name: h.name, text: c.text.split('\n').slice(1).join('\n'), cost: c.cost, colour: h.wl.colour, role: c.wl.role ?? [], active: !!c.wl.use, themes: themesOf(c) } }),
  charge: card(WL_CHARGE),
  svInGame: WL_SV_IN_GAME,
  // the Rework tab: a proposal per colour (Black first), each card's text now beside what it would be
  rework: {
    colour: 'black', title: REWORK_TITLE, lede: REWORK_LEDE, principles: REWORK_PRINCIPLES,
    cards: REWORK_BLACK.map(r => { const c = WL_MAIN_DECK.find(x => x.id === r.id); return { ...r, name: c.name, type: c.type, copies: c.copies, was: c.text, wasCost: c.cost, art: art(r.id) } }),
    commanders: REWORK_BLACK_COMMANDERS.map(r => { const h = WL_HEROES.find(x => x.id === r.id); const c = WL_COMMANDERS.find(x => x.id === h.cmd); return { ...r, name: h.name, was: c.text.split('\n').slice(1).join('\n'), wasCost: c.cost, art: art(h.id) || art(h.cmd) } }),
  },
  themes: THEMES,
}
const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c'))
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, page)
// the pictures to publish with it: { "art/<file>.webp": "public/dc-art/<file>.webp" }
writeFileSync(dirname(out) + '/art-files.json', JSON.stringify(Object.fromEntries([...arts].sort().map(a => ['art/' + a + '.webp', 'public/dc-art/' + a + '.webp'])), null, 1))
console.log('wrote', out, (page.length / 1024).toFixed(0) + ' KB', data.cards.length, 'designs')
