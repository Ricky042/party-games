// Builds the War of Light artifact (the set, its decks, keywords, balance and every card) from src/data/dcWolCards.ts:
//   node tools/wol/build.mjs [out.html]      (default A:/claude-work/wol-artifact/war-of-light.html)
// The page is tools/wol/page.html with the data in place of __DATA__.
/* global console, process, URL */
import { createServer } from 'vite'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const out = process.argv[2] ?? 'A:/claude-work/wol-artifact/war-of-light.html'
const s = await createServer({ root: 'A:/BloodOnTheClocktower', configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const { WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_HEROES, WL_BACKS, WL_COLOURS, WL_COMMANDERS, WL_VP, WL_SV_IN_GAME } = await s.ssrLoadModule('/src/data/dcWolCards.ts')
// the live set (git HEAD), to show what the proposed pass changes
writeFileSync('src/data/__wolHead.ts', execSync('git show HEAD:src/data/dcWolCards.ts', { maxBuffer: 1 << 26 }).toString())
let OLD
try { OLD = await s.ssrLoadModule('/src/data/__wolHead.ts') } finally { unlinkSync('src/data/__wolHead.ts') }
const RW = await import('./rework.mjs')
const ID = await import('./ideas.mjs')
const SHOW_REWORK = false
const SHOW_IDEAS = false
const PR = await import('./proposed.mjs')
import { execSync } from 'node:child_process'
import { unlinkSync } from 'node:fs'
// each card's picture (the app's own, public/dc-art/<file>.webp), published beside the page as art/<file>.webp
const { artFile } = await s.ssrLoadModule('/src/components/dc/artAliases.ts')
const arts = new Set()
const art = id => { const a = artFile(id); if (a) arts.add(a); return a ?? '' }
await s.close()

function keywords(c) {
  const k = []
  const w = c.wl ?? {}
  if (w.madness) k.push('Madness')
  if (w.undying) k.push('Undying')
  if (/Devour \d/.test(c.text)) k.push('Devour')
  if (/Resurrect [\dX]/.test(c.text)) k.push('Resurrect')
  if (w.dredge) k.push('Dredge')
  if (/Tithe \d/.test(c.text)) k.push('Tithe')
  if (/Evolve/.test(c.text)) k.push('Evolve')
  if (/Mill \d/.test(c.text)) k.push('Mill')
  if (/Delirium/.test(c.text)) k.push('Delirium')
  if (/[Ss]urveil/.test(c.text)) k.push('Surveil')
  return k
}
// What each card does and wants, read from its rules data (not its text), for the saturation table. Each id is a row.
const THEMES = [
  ['Keywords', [['k:Madness', 'Madness'], ['k:Undying', 'Undying'], ['k:Devour', 'Devour'], ['k:Resurrect', 'Resurrect'], ['k:Dredge', 'Dredge'], ['k:Tithe', 'Tithe'], ['k:Evolve', 'Evolve'], ['k:Surveil', 'Surveil'], ['k:Mill', 'Mill'], ['k:Delirium', 'Delirium']]],
  ['Wants', [
    ['w:discarded', 'Wants to be discarded (Madness)'], ['w:discarding', 'Pays off discarding from your hand'],
    ['w:destroyed', 'Wants to be destroyed (Black Lantern cards)'], ['w:destroying', 'Pays off destroying your cards'],
    ['w:pilePlay', 'Pays off playing from your pile'],
    ['w:crypt', 'Pays off a full Crypt (Tithe) or Resurrecting'], ['w:milled', 'Pays off cards into your pile this turn (Mill)'],
    ['w:pile', 'Pays off what\u2019s in your pile (Delirium, card types)'], ['w:types', 'Pays off card types (typal)'],
    ['w:handEmpty', 'Pays off an empty hand'], ['w:two', 'Pays off discarding two or more'],
  ]],
  ['Does', [
    ['d:power', 'Gives Power'], ['d:draw', 'Draws cards'], ['d:discard', 'Discards from your hand'],
    ['d:mill', 'Mills your deck into your pile'], ['d:surveil', 'Surveils'], ['d:destroy', 'Destroys your own cards'],
    ['d:pilePlay', 'Plays cards from your pile (Undying too)'], ['d:takePile', 'Takes cards back from your pile'],
    ['d:fromCrypt', 'Resurrects from a Crypt'], ['d:gain', 'Gains cards or Kicks'], ['d:toTop', 'Puts cards on top of your deck'],
    ['d:discount', 'Makes Super-Villains cheaper'],
  ]],
  ['Against foes', [
    ['f:discard', 'Makes foes discard'], ['f:mill', 'Mills foes’ decks'], ['f:weakness', 'Gives Weaknesses'],
    ['f:destroy', 'Destroys foes’ cards (hand, deck)'], ['f:ongoing', 'Removes Ongoing cards or Locations'], ['f:steal', 'Takes or plays foes’ cards'],
    ['f:starter', 'Puts starters on foes’ decks'],
  ]],
  ['Frames', [['t:attack', 'Attacks'], ['t:defense', 'Defenses'], ['t:ongoing', 'Ongoing cards'], ['t:location', 'Locations'], ['t:endVp', 'VP at the end of the game']]],
]
const FOE = { discardRandom: 'f:discard', discardOrWeakness: 'f:discard', mill: 'f:mill', weakness: 'f:weakness', weaknessPerOngoing: 'f:weakness', destroyTopIfCost: 'f:destroy', destroyRandomHand: 'f:destroy',
  destroyHighest: 'f:destroy', destroyOngoing: 'f:ongoing', destroyRandomOngoing: 'f:ongoing', bounceOngoing: 'f:ongoing', stealDiscard: 'f:steal', playTop: 'f:steal', topdeckStarter: 'f:starter' }
const SELF = { power: 'd:power', draw: 'd:draw', discard: 'd:discard', mill: 'd:mill', surveil: 'd:surveil', destroy: 'd:destroy', destroySelf: 'd:destroy', devour: 'd:destroy', resurrect: 'd:fromCrypt', gain: 'd:gain', kick: 'd:gain',
  toTop: 'd:toTop', svDiscount: 'd:discount', destroyInPlay: 'f:ongoing' }
const MEM = { madness: 'w:discarding', discHand: 'w:discarding', pilePlay: 'w:pilePlay', undying: 'w:pilePlay', destroyed: 'w:destroying', resurrect: 'w:crypt', milled: 'w:milled' }
const COND = c => c.tide ? 'w:milled' : c.delirium ? 'w:pile' : c.mem === 'discHand' && c.min >= 2 ? 'w:two' : c.handEmpty ? 'w:handEmpty' : c.played || c.playedTypes ? 'w:types' : c.cryptMin || c.tithe ? 'w:crypt' : c.evolved ? 'w:destroyed' : c.mem ? MEM[c.mem] : null
const COUNT = p => !p ? null : p.of === 'mem' ? MEM[p.key] : p.of === 'crypt' ? 'w:crypt' : p.of === 'evolve' ? 'w:destroyed' : p.of === 'playedTypes' ? 'w:types' : p.of === 'tide' ? 'w:milled' : ['pileType', 'pileTypes'].includes(p.of) ? 'w:pile' : null
const WHEN = { discard: 'w:discarding', madness: 'w:discarding', destroyed: 'w:destroying', resurrect: 'w:crypt', mill: 'w:milled', surveil: 'w:milled', pilePlay: 'w:pilePlay',
  typesPlayed3: 'w:types', playHero: 'w:types', playVillain: 'w:types' }
const VPW = { madness: 'w:discarding', undying: 'w:pilePlay', tide: 'w:milled', delirium: 'w:pile', locations: 'w:types', types: 'w:types' }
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
  walk(w.fx); walk(w.madness); walk(w.defend); foe(w.fa)
  for (const tr of [...(w.on ?? []), ...(w.pile ?? [])]) { add(WHEN[tr.when]); walk(tr.ops) }
  if (w.use) {
    const k = w.use.cost.k
    add(k === 'discard' ? 'd:discard' : k === 'destroyHand' || k === 'destroyPile' || k === 'self' ? 'd:destroy' : k === 'topFromHand' ? 'd:toTop' : null)
    walk(w.use.ops)
  }
  if (w.madness) add('w:discarded')
  if (c.blBack || c.blFront) add('w:destroyed')
  if (w.dredge) add('d:destroy')
  if (w.devourLess) add('w:destroying')
  if (w.tidePlus) add('w:milled')
  if (w.vp) add(VPW[w.vp])
  if (w.undying || w.undyingPlus || w.undyingGrant) add('d:pilePlay')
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
// The Rework tab's data: every row of rework.mjs with the card it changes (its name, type, copies and text now). Every
// card of the set must have a row, so nothing is left out of the proposal.
function rework() {
  const pic = (id, over) => { if (over) { arts.add(over); return over } return art(id) }
  const missing = WL_MAIN_DECK.filter(c => !RW.REWORK_CARDS.some(r => r.id === c.id)).map(c => c.id)
  const missingBacks = WL_BACKS.filter(c => !RW.REWORK_BACKS.some(r => r.id === c.id)).map(c => c.id)
  if (missing.length || missingBacks.length) throw new Error('rework.mjs leaves out ' + [...missing, ...missingBacks].join(', '))
  const row = (r, c) => ({
    ...r, name: r.name ?? c?.name ?? r.id, type: r.type ?? c?.type ?? 'hero', copies: r.copies ?? c?.copies ?? 1,
    colour: r.colour ?? c?.wl?.colour, cost: r.cost ?? c?.cost ?? 0, blBack: r.blBack ?? c?.blBack ?? '', was: c?.text ?? '', wasCost: c?.cost ?? null,
    wasName: c && r.name && r.name !== c.name ? c.name : '', wasColour: c && r.colour && r.colour !== c.wl?.colour ? c.wl?.colour : '',
    text: r.cut ? '' : r.text ?? c?.text ?? '', art: pic(r.id, r.art),
  })
  return {
    title: RW.REWORK_TITLE, lede: RW.REWORK_LEDE, principles: RW.REWORK_PRINCIPLES,
    cards: RW.REWORK_CARDS.map(r => row(r, WL_MAIN_DECK.find(x => x.id === r.id))),
    backs: RW.REWORK_BACKS.map(r => ({ ...row(r, WL_BACKS.find(x => x.id === r.id)), type: 'villain', copies: 0, frontName: RW.REWORK_CARDS.find(x => x.id === r.front)?.name ?? WL_MAIN_DECK.find(x => x.id === r.front)?.name ?? r.front })),
    commanders: RW.REWORK_COMMANDERS.map(r => {
      const h = WL_HEROES.find(x => x.id === r.id); const c = WL_COMMANDERS.find(x => x.id === h.cmd)
      const was = c.text.split('\n').slice(1).join('\n')
      return { ...r, name: h.name, colour: h.wl.colour, type: 'commander', copies: 1, was, wasCost: c.cost, text: r.text ?? was, art: art(h.id) || art(h.cmd) }
    }),
    villains: RW.REWORK_VILLAINS.map(r => { const c = WL_SUPER_VILLAINS.find(x => x.id === r.id); return { ...r, name: c.name, colour: c.wl.colour, type: 'villain', copies: 1, cost: c.cost, was: c.text, wasCost: c.cost, art: art(r.id) } }),
  }
}
// The Proposed changes tab: every card whose text or cost differs from the live set (git HEAD), with what it was
function proposed() {
  const groups = []
  const all = [...WL_MAIN_DECK, ...WL_SUPER_VILLAINS]
  const oldAll = [...OLD.WL_MAIN_DECK, ...OLD.WL_SUPER_VILLAINS]
  const changed = all.map(c => ({ c, o: oldAll.find(x => x.id === c.id) })).filter(({ c, o }) => o && (o.text !== c.text || o.cost !== c.cost || (o.firstAppearance || '') !== (c.firstAppearance || '')))
  for (const col of [...new Set([...Object.keys(WL_COLOURS), 'orange'])]) {
    const items = changed.filter(({ c }) => c.wl?.colour === col).map(({ c, o }) => ({
      kind: c.id.startsWith('wlSv') ? 'villain' : 'card', id: c.id, name: c.name, type: c.type, cost: c.cost, colour: col, text: c.text, fa: c.firstAppearance || '',
      was: o.text, wasCost: o.cost, wasFa: o.firstAppearance || '', why: PR.WHY[c.id] ?? '', art: art(c.id),
    }))
    if (items.length) groups.push({ title: (WL_COLOURS[col]?.name ?? 'Super-Villains') + ' · ' + items.length, items })
  }
  return { title: PR.PROPOSED_TITLE, lede: PR.PROPOSED_LEDE, rules: PR.RULES, groups }
}
const data = {
  colours: WL_COLOURS,
  cards: WL_MAIN_DECK.map(card),
  backs: WL_BACKS.map(card),
  villains: WL_SUPER_VILLAINS.map(card),
  heroes: WL_HEROES.map(h => { const c = WL_COMMANDERS.find(x => x.id === h.cmd); return { art: art(h.id) || art(h.cmd), id: h.id, name: h.name, text: c.text.split('\n').slice(1).join('\n'), cost: c.cost, colour: h.wl.colour, role: c.wl.role ?? [], active: !!c.wl.use, themes: themesOf(c) } }),
  vp: { cost: WL_VP.cost },
  svInGame: WL_SV_IN_GAME,
  // the Rework tab: none now. The whole-set rework (tools/wol/rework.mjs, kept as the record of the proposal) is in
  // the game (#310); pass rework() here again to show a new proposal beside the set.
  rework: SHOW_REWORK ? rework() : null,
  // the Ideas tab: proposals not in the game (tools/wol/ideas.mjs)
  // (hidden since 2026-11-24, the user: pass { title: ID.IDEAS_TITLE, lede: ID.IDEAS_LEDE, sections: ID.IDEAS } to show it)
  proposed: proposed(),
  ideas: SHOW_IDEAS ? { title: ID.IDEAS_TITLE, lede: ID.IDEAS_LEDE, sections: ID.IDEAS } : null,
  themes: THEMES,
  // the latest patch, at the top of the set (replace it with each patch; the history is in docs/decisions.md)
  patch: {
    date: '2026-11-24', title: 'Delirium X, defences draw, Mill, the Ring is +1',
    notes: [
      ['Delirium is now Delirium X.', 'Each card names its own number: the effect happens if your discard pile and Crypt together hold X or more card types. X is 3 on the cheaper payoffs (Star Sapphire Ring, Heartbreak, Sapphire Gaze, Carol Ferris, Dove, Fatal Devotion, Hawkgirl, Miri Riam, Deborah Camille Darnell, Fatality, and the Dove and Hawkgirl Black Lantern sides) and 4 on the big ones (Love’s Embrace, The Predator, Love Conquers All, The Heart of Zamaron, the Violet Central Battery, Deborah’s Black Lantern side). It was a flat 4.'],
      ['Every Defense draws a card.', 'Grave Chill, Laira, Entity’s Grace, Trickster, Foresight, Sapphire Gaze and Violet Shield now draw a card too when used (the other four already did): a Defense replaces itself.'],
      ['Tide is now Mill.', 'Same rule (N or more cards went from your deck or hand into your discard pile this turn), a name that isn’t about water. 15 cards reworded.'],
      ['Black Lantern Ring gives +1 Power.', 'Bought, then played free from the pile with Undying, it was a free card at +2. The one nerf.'],
      ['Dredge and Tithe cards get +1 Power.', 'Dark Summons, Death’s Embrace, Skallox, Red Lantern Ring and White Lantern Ring did nothing when Dredge was bad and Tithe missed.'],
    ],
  },
}
const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c'))
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, page)
// the pictures to publish with it: { "art/<file>.webp": "public/dc-art/<file>.webp" }
writeFileSync(dirname(out) + '/art-files.json', JSON.stringify(Object.fromEntries([...arts].sort().map(a => ['art/' + a + '.webp', 'public/dc-art/' + a + '.webp'])), null, 1))
console.log('wrote', out, (page.length / 1024).toFixed(0) + ' KB', data.cards.length, 'designs')
