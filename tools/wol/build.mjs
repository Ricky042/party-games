// Builds the War of Light artifact (the set, its decks, keywords, balance and every card) from src/data/dcWolCards.ts:
//   node tools/wol/build.mjs [out.html]      (default A:/claude-work/wol-artifact/war-of-light.html)
// The page is tools/wol/page.html with the data in place of __DATA__.
/* global console, process, URL */
import { createServer } from 'vite'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const out = process.argv[2] ?? 'A:/claude-work/wol-artifact/war-of-light.html'
const s = await createServer({ root: 'A:/BloodOnTheClocktower', configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, appType: 'custom', optimizeDeps: { noDiscovery: true, include: [] } })
const { WLB_VILLAINS } = await s.ssrLoadModule('/src/data/wolbVillains.ts')
const { WL_MAIN_DECK, WL_SUPER_VILLAINS, WL_HEROES, WL_BACKS, WL_COLOURS, WL_COMMANDERS, WL_VP, WL_SV_IN_GAME } = await s.ssrLoadModule('/src/data/dcWolCards.ts')
// the live set (git HEAD), to show what the proposed pass changes
writeFileSync('src/data/__wolHead.ts', execSync('git show HEAD:src/data/dcWolCards.ts', { maxBuffer: 1 << 26 }).toString())
let OLD
try { OLD = await s.ssrLoadModule('/src/data/__wolHead.ts') } finally { unlinkSync('src/data/__wolHead.ts') }
const RW = await import('./rework.mjs')
const ID = await import('./ideas.mjs')
const SV = await import('./svIdeas.mjs')
const SHOW_REWORK = false
const SHOW_IDEAS = false
const PR = await import('./proposed.mjs')
import { execSync } from 'node:child_process'
import { existsSync, statSync, unlinkSync } from 'node:fs'
// each card's picture (the app's own, public/dc-art/<file>.webp), published beside the page as art/<file>.webp
const { artFile } = await s.ssrLoadModule('/src/components/dc/artAliases.ts')
const arts = new Set()
const art = id => { const a = artFile(id); if (a) arts.add(a); return a ?? '' }
// the Card tiers tab: each set's cards as its shipped Champion rates them (tools/ml/card-tiers.ts, tools/ml/buy-menu.ts)
const { tierCards } = await s.ssrLoadModule('/src/utils/dc/ml/tiers.ts')
const { MAIN_DECK: BASE_DECK, dcCard } = await s.ssrLoadModule('/src/data/dcCards.ts')
// the Saltroad tab (tools/wol/saltroad.mjs): our own world on this engine
const { saltroadData } = await import('./saltroad.mjs')
const SALTROAD = await saltroadData(s, art)
// the Balanced tab: the overlay (src/utils/dc/wolPatch.ts) flips the live cards to War of Light Balanced while it is read
const { syncWlPool, wlbRemade, pristineCard } = await s.ssrLoadModule('/src/utils/dc/wolPatch.ts')
const { cardOf: cardOfB } = await s.ssrLoadModule('/src/utils/dc/core.ts')
await s.close()
const readJson = p => JSON.parse(readFileSync(new URL('../../' + p, import.meta.url), 'utf8'))
const champ = f => readJson('src/data/ml/' + f)
function tierSet(id, name, file, deck, champion, menu) {
  const data = readJson(file)
  const rows = data.rows.map(([cid, colour, type, cost, offered, bought, seats, lift, turn]) => ({ id: cid, colour, type, cost, offered, bought, seats, lift, turn }))
  const by = Object.fromEntries(['all', 'str', 'take'].map(m => [m, new Map(tierCards(rows, m).map((c, i) => [c.id, { tier: c.tier, rank: i + 1, c }]))]))
  const r3 = n => Math.round(n * 1000) / 1000
  const cards = rows.map(r => {
    const c = deck.find(x => x.id === r.id), t = by.all.get(r.id).c
    return { id: r.id, name: c?.name ?? r.id, text: c?.text ?? '', type: r.type, cost: r.cost, colour: r.colour, art: art(r.id),
      offered: r.offered, bought: r.bought, seats: r.seats, turn: r.turn, take: r3(t.take), win: r3(t.win),
      tier: { all: by.all.get(r.id).tier, str: by.str.get(r.id).tier, take: by.take.get(r.id).tier },
      order: { all: by.all.get(r.id).rank, str: by.str.get(r.id).rank, take: by.take.get(r.id).rank } }
  })
  return { id, name, games: data.games, seats: data.seats, players: data.players ?? [4, 5], champion, cards, menu: menu ?? null }
}
const TIERS = [
  tierSet('wol', 'War of Light', 'src/data/wolTiers.json', WL_MAIN_DECK, 'E0', readJson('src/data/wolBuyMenu.json')),
  tierSet('base', 'Base set', 'src/data/baseTiers.json', BASE_DECK, champ('baseChampion.json').label ?? 'B'),
]
// Emerald Dawn's (decision 658): its own Champion playing itself (tools/ml/wolb-study.ts), its cards read with the patch on
if (existsSync(new URL('../../src/data/wolbTiers.json', import.meta.url))) {
  syncWlPool({ wol: true, wlPool: 'balanced' })
  try { TIERS.splice(1, 0, tierSet('wolb', 'Emerald Dawn', 'src/data/wolbTiers.json', WL_MAIN_DECK, champ('wolbChampion.json').label ?? 'G')) }
  finally { syncWlPool({ wol: true, wlPool: 'wol' }) }
}
// the base set by the card value ledger (docs/sim.md, "The card value ledger"): a copy's whole worth over par for its
// cost, from the latest valuation of the sim's pile (npm run sim:lab -- value --game base); left out when there is none
function valueSet() {
  const f = process.env.WOL_VALUE ?? 'sim-out/value/base/value/result.json'
  if (!existsSync(f)) return null
  const r = JSON.parse(readFileSync(f, 'utf8'))
  const r1 = n => (typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 10) / 10 : null)
  const blended = r.cards.some(c => typeof c.score === 'number')
  const rated = r.cards.filter(c => c.tier && c.tier !== '—' && typeof c.rating === 'number').sort((a, b) => (blended ? (b.score ?? -1) - (a.score ?? -1) : 0) || b.rating - a.rating)
  const im = m => (m && typeof m.m === 'number' && m.n >= 50 ? Math.round(m.m) : null)
  const cards = rated.map((c, i) => {
    const d = dcCard(c.id), tier = { all: c.tier, str: c.tier, take: c.tier }, order = { all: i + 1, str: i + 1, take: i + 1 }
    return { id: c.id, name: d.name, text: d.text, type: c.type, sv: !!c.sv, cost: c.cost, colour: '', art: art(c.id), tier, order, take: 0, win: c.lift,
      rating: Math.round(c.rating), value: r1(c.valuePerCopy), play: r1(c.pePerCopy), def: r1(c.defPerCopy) ?? 0, vp: r1(c.vpEnd), vpPe: r1(c.vpPe),
      plays: r1(c.playsPerCopy), turn: r1(c.acqTurn), lift: Math.round(c.lift * 100) / 100,
      score: typeof c.score === 'number' ? Math.round(c.score) : null, ratingTier: c.ratingTier ?? c.tier,
      impact: im(c.impact?.all), impactSe: c.impact?.all?.se != null ? r1(c.impact.all.se) : null, buys: c.impact?.all?.n ?? 0,
      impEarly: im(c.impact?.t1_4), impMid: im(c.impact?.t5_9), impLate: im(c.impact?.t10), pick: typeof c.pick === 'number' ? Math.round(100 * c.pick) : null,
      early: r1(c.pe.early?.m), mid: r1(c.pe.mid?.m), late: r1(c.pe.late?.m), par: r1(r.copyCurve.a + r.copyCurve.b * c.cost) }
  })
  return { id: 'baseValue', name: 'Base set: value', kind: 'value', blended, games: r.games, players: Object.keys(r.byN).map(Number).sort(), champion: '', cards, menu: null,
    par: { a: r1(r.copyCurve.a), b: Math.round(r.copyCurve.b * 100) / 100 }, at: statSync(f).mtime.toISOString().slice(0, 16).replace('T', ' ') }
}
const VALUE = valueSet()
if (VALUE) TIERS.push(VALUE)
for (const t of TIERS) if (t.menu) for (const p of Object.values(t.menu.power)) for (const pick of p.picks) art(pick[0])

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
const COND = c => c.mill ? 'w:milled' : c.delirium ? 'w:pile' : c.mem === 'discHand' && c.min >= 2 ? 'w:two' : c.handEmpty ? 'w:handEmpty' : c.played || c.playedTypes ? 'w:types' : c.cryptMin || c.tithe ? 'w:crypt' : c.evolved ? 'w:destroyed' : c.mem ? MEM[c.mem] : null
const COUNT = p => !p ? null : p.of === 'mem' ? MEM[p.key] : p.of === 'crypt' ? 'w:crypt' : p.of === 'evolve' ? 'w:destroyed' : p.of === 'playedTypes' ? 'w:types' : p.of === 'mill' ? 'w:milled' : ['pileType', 'pileTypes'].includes(p.of) ? 'w:pile' : null
const WHEN = { discard: 'w:discarding', madness: 'w:discarding', destroyed: 'w:destroying', resurrect: 'w:crypt', mill: 'w:milled', surveil: 'w:milled', pilePlay: 'w:pilePlay',
  typesPlayed3: 'w:types', playHero: 'w:types', playVillain: 'w:types' }
const VPW = { madness: 'w:discarding', undying: 'w:pilePlay', mill: 'w:milled', delirium: 'w:pile', locations: 'w:types', types: 'w:types' }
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
  if (w.millPlus) add('w:milled')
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
  // nothing differs from the live set: no Proposed section (its rules list is the 2026-11-25 pass, live since)
  return groups.length ? { title: PR.PROPOSED_TITLE, lede: PR.PROPOSED_LEDE, rules: PR.RULES, groups } : null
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
  // the Super-Villain pass ideas (tools/wol/svIdeas.mjs, 2026-11-30) show on their own
  ideas: SHOW_IDEAS ? { title: ID.IDEAS_TITLE, lede: ID.IDEAS_LEDE, sections: ID.IDEAS } : { title: SV.SV_IDEAS_TITLE, lede: SV.SV_IDEAS_LEDE, sections: SV.SV_IDEAS },
  themes: THEMES,
  tiers: TIERS,
  // the base Champion by table size and by hero (tools/ml/hero-report.ts)
  champ: JSON.parse(readFileSync('src/data/baseHeroes.json', 'utf8')),
  saltroad: SALTROAD,
  // the latest patch, at the top of the set (replace it with each patch; the history is in docs/decisions.md)
  patch: {
    date: '2026-11-27', title: 'Trophy or weapon, and the leader pays more',
    notes: [
      ['Trophy or weapon.', 'Beat a Super-Villain and choose. A Trophy stays in front of you for its full VP and never joins your deck. A Weapon goes into your discard pile and is worth 1 VP, wherever it ends up. The last Super-Villain is always a Trophy.'],
      ['The leader pays more.', 'Your next Super-Villain costs 1 more for each you have beaten beyond whoever has beaten the fewest. A tie on VP goes to whoever beat more.'],
    ],
  },
}
// The Balanced tab (the keyword rework, docs/games/dc-war-of-light-rework.md): the whole Balanced set beside War of Light's
// text. The live cards are flipped to Balanced, copied as plain data, then flipped back (pictures: art() follows the pool,
// so a remade card shows its own wlb<Id> picture).
function balanced() {
  let remade = new Set()
  const pristine = id => { try { return pristineCard(id) } catch { return null } }
  const bKeywords = c => {
    const w = c.wl ?? {}, t = c.text, k = []
    if (w.madness) k.push('Madness')
    if (w.undying) k.push('Undying')
    if (w.recall) k.push('Recall')
    if (w.delve) k.push('Delve')
    if (w.will || /\bWill\b/.test(t)) k.push('Will')
    if (/Resurrect [\dX]/.test(t)) k.push('Resurrect')
    if (/Entomb \d/.test(t)) k.push('Entomb')
    if (w.ember || /Ember —/.test(t)) k.push('Ember')
    if (/[Ss]urveil/.test(t)) k.push('Surveil')
    if (c.ongoing && c.type !== 'location') k.push('Construct')
    return k
  }
  const bcard = c => {
    const o = pristine(c.id)
    const was = o ? { name: o.name, text: o.text, cost: o.cost, copies: o.copies, type: o.type, colour: o.wl?.colour, fa: o.firstAppearance || '' } : null
    const differs = was && (was.text !== c.text || was.cost !== c.cost || was.copies !== c.copies || was.type !== c.type || was.colour !== c.wl?.colour || was.name !== c.name || was.fa !== (c.firstAppearance || ''))
    const status = !was ? 'new' : remade.has(c.id) ? 'new' : differs ? 'changed' : 'kept'
    return {
      id: c.id, name: c.name, type: c.type, cost: c.cost, vp: c.vp, copies: c.copies, text: c.text, colour: c.wl?.colour,
      attack: !!c.attack, defense: !!c.defense, ongoing: !!c.ongoing, construct: !!c.ongoing && c.type !== 'location', location: c.type === 'location',
      bl: !!(c.blBack || c.blFront), blFront: c.blFront || '', keywords: bKeywords(c), endVp: c.vp === null, fa: c.firstAppearance || '',
      status, was: status === 'kept' ? null : was, art: art(c.id),
    }
  }
  syncWlPool({ wol: true, wlPool: 'balanced' })
  try {
    remade = wlbRemade()
    const rules = readJson('src/data/wolBalanced.json').patch.rules ?? {}
    const cards = WL_MAIN_DECK.filter(c => c.copies > 0).map(bcard)
    const inDeck = new Set(cards.map(c => c.id))
    const backs = WL_BACKS.filter(c => !c.blFront || inDeck.has(c.blFront)).map(bcard)
    const villains = WLB_VILLAINS.map(bcard)
    const commanders = WL_HEROES.map(h => {
      const c = WL_COMMANDERS.find(x => x.id === h.cmd), o = pristine(c.id), oh = pristine(h.id)
      const lines = c.text.split('\n'), olines = o ? o.text.split('\n') : lines
      const text = lines.slice(1).join('\n'), wasText = olines.slice(1).join('\n')
      const wasColour = oh?.wl?.colour ?? o?.wl?.colour
      const renamed = !!oh && oh.name !== h.name
      const moved = wasText !== text || (o && o.cost !== c.cost) || (wasColour && wasColour !== h.wl.colour)
      return { id: h.id, name: h.name, colour: h.wl.colour, cost: c.cost, text, unlock: c.wl.unlock ?? null, art: art(h.id) || art(h.cmd), keywords: bKeywords({ ...c, text }),
        status: !o ? 'new' : renamed ? 'new' : moved ? 'changed' : 'kept',
        was: o && (renamed || moved) ? { name: oh?.name ?? o.name, text: wasText, cost: o.cost, colour: wasColour } : null }
    })
    // cards that left the set: in War of Light's main deck, not in Balanced's
    const cut = WL_MAIN_DECK.filter(c => !(c.copies > 0)).map(c => { const o = pristine(c.id); return { id: c.id, name: o?.name ?? c.name, colour: o?.wl?.colour, cost: o?.cost, type: o?.type, text: o?.text ?? '' } })
    // the user's rulings (8 Dec), counted as src/utils/dc/wolBalancedCards.test.ts counts them
    const live = WL_MAIN_DECK.filter(c => c.copies > 0)
    const own = c => { const { unlock: _u, ...r } = c.wl ?? {}; return JSON.stringify(r) }
    const has = {
      Madness: c => !!c.wl?.madness?.length, Recall: c => !!c.wl?.recall, Undying: c => !!c.wl?.undying, Delve: c => !!c.wl?.delve,
      Resurrect: c => /"k":"resurrect"/.test(own(c)), Will: c => !!c.wl?.will || /"cost":\{"k":"will"/.test(own(c)),
      Surveil: c => /"k":"surveil"/.test(own(c)), Entomb: c => /"k":"entomb"/.test(own(c)), Ember: c => !!c.wl?.ember?.length,
    }
    const NAME = { yellow: 'Yellow', blue: 'Blue', black: 'Black', red: 'Red', green: 'Green', white: 'White' }
    const copiesOf = (cols, f) => live.filter(c => cols.includes(c.wl?.colour) && f(c)).reduce((t, c) => t + c.copies, 0)
    const checks = []
    for (const col of Object.keys(NAME)) { const n = copiesOf([col], c => c.ongoing && c.type !== 'location'); checks.push({ rule: '9 Construct copies a colour', where: NAME[col], n, target: '9', ok: n === 9 }) }
    for (const [col, kw] of [['yellow', 'Madness'], ['blue', 'Recall'], ['black', 'Undying'], ['red', 'Delve'], ['green', 'Will'], ['white', 'Resurrect']]) {
      const n = copiesOf([col], has[kw]); checks.push({ rule: '20+ copies of ' + kw, where: NAME[col], n, target: '20+', ok: n >= 20 })
    }
    for (const [kw, cols, side] of [['Surveil', ['yellow', 'blue', 'black'], 'Discard side'], ['Entomb', ['red', 'green', 'white'], 'Destroy side'], ['Ember', ['red', 'green', 'white'], 'Destroy side']]) {
      const n = copiesOf(cols, has[kw]); checks.push({ rule: '20+ copies of ' + kw, where: side, n, target: '20+', ok: n >= 20 })
    }
    const big = ops => /"k":"draw","n":[2-9]/.test(JSON.stringify(ops ?? []))
    const free2 = live.filter(c => big(c.wl?.fx) || (c.wl?.on ?? []).some(t => big(t.ops)))
    checks.push({ rule: 'Draw 2+ only behind a keyword', where: 'Every card', n: free2.length, target: '0 free', ok: !free2.length })
    const ent = [...live, ...WL_BACKS, ...WL_SUPER_VILLAINS, ...WL_COMMANDERS].flatMap(c => [...own(c).matchAll(/"k":"entomb","n":(\d+)/g)].map(m => +m[1]))
    checks.push({ rule: 'Every Entomb 1 higher (3 or more)', where: 'Every card', n: Math.min(...ent), target: 'lowest 3+', ok: Math.min(...ent) >= 3 })
    const state = [
      ['Playable', 'Emerald Dawn (once War of Light Balanced) has a row of its own in the DC lobby, beside War of Light, with its own lab at /#/ed-lab. Every rule, card, picture and table piece here is in the game.'],
      ['Pictures', 'Every card has its art; the ' + cards.filter(c => c.status === 'new').length + ' new cards and the Green Lanterns have pictures of their own.'],
      ['Villains', 'Eighteen new Super-Villains, three a colour, with no First Appearance and no trophy. Six a game, no tiers: the first is one of Psycho-Pirate, Sinestro, Grodd, Black Racer, Trigon or the Controllers (never Lobo), and each later one is picked as he turns face up to suit the colours the table is building. His price and VP are set then: 1.4 × the median Power made last turn plus villains beaten, kept 9 to 21; VP a third of it. A Reign stops him being beaten until everyone has had a turn at him, then the price wears down 1 a turn, 3 at most. While on top his passive warps the turn for whoever is up (Ranx: Batteries hold 2; Sinestro: a hand of 4; Kanjar Ro: Will costs 1 more; Eclipso: nothing comes back). A beaten one sits beside your Battery outside its three slots, works every turn and can’t be destroyed.'],
      ['Commanders', 'Twelve new commanders, two a colour. Nobody is dealt a hero: a seat shows a ring of the colours you own until you call a commander, once a game, by a checklist of its own (cards you own by keyword, type or cost, cards in your Crypt, things you have done).'],
      ['Draw', 'With no mid-turn reshuffle, draw 1 is safe again (Scarecrow, Resurrection Man, Slushh, Undying Will); draw 2 or more still sits behind a keyword.'],
      ['Constructs', 'A Construct with no effect on entry asks BUILD IT (into the Battery) or PLAY IT (once, no slot).'],
      ['Bots', 'Easy and Medium bots play it to the end (a bot that throws plays the plain answer and says so). They are not good yet; training waits on your word.'],
      ['Waiting on you', 'War of Light #601–603 (Conquest, the Nekron, Parallax, Anti-Monitor and Champion reworks) is set aside for your approval; it is not in this.'],
    ]
    const shots = [['wl-balanced-table', 'The table: the Battery (2 of 3 slots) and the Will chip'], ['wl-balanced-full', 'A fourth Construct: the Battery is full, destroy one']]
      .map(([f, caption]) => ({ src: 'art/screens/' + f + '.png', caption }))
    return { rules, cards, backs, villains, commanders, cut, checks, state, shots, colours: ['yellow', 'blue', 'black', 'red', 'green', 'white'] }
  } finally { syncWlPool({ wol: true, wlPool: 'wol' }) }
}
data.balanced = balanced()
// the Brightest Day tab (tools/wol/brightest.mjs): a brand new set to vote on, YES / NO and a comment a card
data.brightest = (await import('./brightest.mjs')).brightestData()
// the Art & Skywharf tab (tools/wol/skywharf.mjs): the house art style, full-art cards and a world of our own
{
  const houseFile = 'A:/claude-work/art-klein/cards10.json'
  const house = existsSync(houseFile) ? JSON.parse(readFileSync(houseFile, 'utf8')).styles?.house : null
  data.skywharf = (await import('./skywharf.mjs')).skywharfData(house)
}
// the Emerald Dawn report tab (tools/wol/wolb-report.mjs, decision 658): its shipped Champion's self-play study
{
  syncWlPool({ wol: true, wlPool: 'balanced' })
  try {
    const nameOf = id => { try { return cardOfB(id)?.name ?? id } catch { return id } }
    data.wolbReport = (await import('./wolb-report.mjs')).wolbReport(champ('wolbChampion.json').label ?? 'G', nameOf)
  } finally { syncWlPool({ wol: true, wlPool: 'wol' }) }
}
// An artifact holds at most 512 files and the page shows more pictures than that: the ones in tools/wol/inline-art
// (small copies, 256 px) go inside the page as data URLs instead of beside it.
const INLINE = new URL('./inline-art/', import.meta.url)
data.inlineArt = Object.fromEntries(readdirSync(INLINE).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).filter(a => arts.has(a))
  .map(a => [a, 'data:image/webp;base64,' + readFileSync(new URL(a + '.webp', INLINE)).toString('base64')]))
const page = readFileSync(new URL('./page.html', import.meta.url), 'utf8').replace('__DATA__', JSON.stringify(data).replace(/</g, '\\u003c'))
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, page)
// the pictures to publish with it: { "art/<file>.webp": "public/dc-art/<file>.webp" }
writeFileSync(dirname(out) + '/art-files.json', JSON.stringify(Object.fromEntries([...arts].filter(a => !data.inlineArt[a]).sort().map(a => ['art/' + a + '.webp', 'public/dc-art/' + a + '.webp'])), null, 1))
console.log('wrote', out, (page.length / 1024).toFixed(0) + ' KB', data.cards.length, 'designs')
