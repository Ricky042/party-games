// War of Light ML bot (docs/ml.md): how a bot plays, from eval rows (pool.ts, detail 2) — for a champion's report,
// beside the opponents at the same tables and the champion before it. Pure, tested.
import { cardOf } from '../../../utils/dcLogic'
import type { Row } from '../pool'

export interface Style {
  /** games (a seat each) the numbers come from */
  seats: number
  /** per game */
  turns: number
  vpBought: number
  svBeaten: number
  /** of the Super-Villains beaten, the share kept as trophies (the rest taken as weapons) */
  trophies: number
  /** the share of games the commander was called in, and the own turn it first was (in those games) */
  calledShare: number
  calledTurn: number
  powerPerTurn: number
  cardsAtEnd: number
  weaknessShare: number
  /** cards bought a game by cost: 0-2, 3-4, 5-6, 7+ (Victory Points and Super-Villains aside) */
  byCost: [number, number, number, number]
  /** card id → bought a game */
  buys: Record<string, number>
  /** players at the table → the seats' average final score (VP) there; absent in a style.json from before it was kept */
  scores?: Record<string, number>
  /** hero id → its seats, its fair share (win share × players, 1 is even), average score and the cards it bought (counts,
 *  absent before they were kept); absent before it was kept */
  byHero?: Record<string, { seats: number; fair: number; score: number; buys?: Record<string, number> }>
}

const band = (cost: number) => (cost <= 2 ? 0 : cost <= 4 ? 1 : cost <= 6 ? 2 : 3)
const nameOf = (id: string) => { try { return cardOf(id).name } catch { return id } }
const typeOf = (id: string) => { try { return cardOf(id).type } catch { return '?' } }

/** How much each hero plays its own way (the user, 2026-12-05: is there one best style, or does it hang on the hero?).
 *  A hero's buys as shares of all it bought; `shared` is how much of that mix matches the heroes' average mix (1 less
 *  half the summed differences: 100% means it buys exactly as the others do), beside its mix of card types. */
export function heroStyles(byHero: NonNullable<Style['byHero']>): Record<string, { shared: number; types: Record<string, number> }> {
  const heroes = Object.keys(byHero).filter(h => byHero[h].buys && Object.keys(byHero[h].buys!).length)
  const mix = Object.fromEntries(heroes.map(h => {
    const b = byHero[h].buys!, total = Object.values(b).reduce((a, x) => a + x, 0)
    return [h, Object.fromEntries(Object.entries(b).map(([id, x]) => [id, x / total]))]
  }))
  const ids = [...new Set(heroes.flatMap(h => Object.keys(mix[h])))]
  const avg = Object.fromEntries(ids.map(id => [id, heroes.reduce((a, h) => a + (mix[h][id] ?? 0), 0) / heroes.length]))
  return Object.fromEntries(heroes.map(h => {
    const types: Record<string, number> = {}
    for (const [id, x] of Object.entries(mix[h])) types[typeOf(id)] = (types[typeOf(id)] ?? 0) + x
    return [h, { shared: 1 - ids.reduce((a, id) => a + Math.abs((mix[h][id] ?? 0) - avg[id]), 0) / 2, types }]
  }))
}

/** The style of the seats `name` played in `rows` (games that ran into an issue are left out). */
export function styleOf(rows: readonly Row[], name: string): Style {
  const seats = rows.filter(r => !r.issue).flatMap(r => r.s.filter(s => s.b === name))
  const n = seats.length || 1
  const sum = (f: (s: (typeof seats)[number]) => number) => seats.reduce((a, s) => a + f(s), 0)
  const turns = sum(s => s.st?.turns ?? 0)
  const beaten = sum(s => s.bt ?? 0)
  const called = seats.filter(s => (s.st?.called ?? -1) >= 0)
  const owned = sum(s => s.own?.length ?? 0)
  const byCost: Style['byCost'] = [0, 0, 0, 0]
  const buys: Record<string, number> = {}
  for (const s of seats) for (const [, id] of s.st?.buys ?? []) {
    if (id === 'vp' || id === 'sv' || id === '?') continue
    buys[id] = (buys[id] ?? 0) + 1 / n
    byCost[band(cardOf(id).cost)] += 1 / n
  }
  const scores: Record<string, number> = {}
  for (const p of [...new Set(rows.map(r => r.n))].sort((x, y) => x - y)) {
    const at = rows.filter(r => !r.issue && r.n === p).flatMap(r => r.s.filter(s => s.b === name))
    if (at.length) scores[p] = at.reduce((a, s) => a + s.vp, 0) / at.length
  }
  const byHero: Style['byHero'] = {}
  for (const r of rows) if (!r.issue) for (const s of r.s) if (s.b === name && s.h) {
    const h = (byHero[s.h] ??= { seats: 0, fair: 0, score: 0, buys: {} })
    h.seats += 1; h.fair += s.w * r.n; h.score += s.vp
    for (const [, id] of s.st?.buys ?? []) if (id !== 'vp' && id !== 'sv' && id !== '?') h.buys![id] = (h.buys![id] ?? 0) + 1
  }
  for (const h of Object.values(byHero)) { h.fair /= h.seats; h.score /= h.seats }
  return {
    scores, byHero,
    seats: seats.length, turns: turns / n, vpBought: sum(s => s.vb) / n, svBeaten: beaten / n, trophies: sum(s => s.tr ?? 0) / Math.max(1, beaten),
    calledShare: called.length / n, calledTurn: called.reduce((a, s) => a + s.st!.called, 0) / Math.max(1, called.length),
    powerPerTurn: sum(s => s.st?.powerTotal ?? 0) / Math.max(1, turns), cardsAtEnd: owned / n,
    weaknessShare: sum(s => s.own?.filter(c => c === 'weakness').length ?? 0) / Math.max(1, owned), byCost, buys,
  }
}

/** The table and the cards it favours: `cand` against `field` (the others at its tables), and `prev` (the champion
 *  before) when there is one. */
export function styleMd(cand: Style, field: Style, fieldName: string, prev?: Style): string {
  const cols = ['', 'candidate', fieldName, ...(prev ? ['champion before'] : [])]
  const all = [cand, field, ...(prev ? [prev] : [])]
  const row = (label: string, f: (s: Style) => string) => `| ${label} | ${all.map(f).join(' | ')} |`
  const d = (k: number) => (x: number) => x.toFixed(k)
  const pct = (x: number) => `${(100 * x).toFixed(0)}%`
  const lines = [`| ${cols.join(' | ')} |`, `|${' --- |'.repeat(cols.length)}`,
    row('Turns a game', s => d(1)(s.turns)), row('Power a turn', s => d(2)(s.powerPerTurn)),
    row('Victory Points bought', s => d(2)(s.vpBought)), row('Super-Villains beaten', s => d(2)(s.svBeaten)),
    row('…kept as trophies', s => pct(s.trophies)), row('Games the commander is called', s => pct(s.calledShare)),
    row('…on own turn', s => d(1)(s.calledTurn)), row('Cards owned at the end (starters aside)', s => d(1)(s.cardsAtEnd)),
    row('…of them Weaknesses', s => pct(s.weaknessShare)),
    ...[...new Set(all.flatMap(s => Object.keys(s.scores ?? {})))].sort((x, y) => +x - +y)
      .map(p => row(`Average score, ${p} players`, s => (s.scores?.[p] === undefined ? '–' : d(1)(s.scores[p])))),
    ...(['0-2', '3-4', '5-6', '7+'] as const).map((b, i) => row(`Cards bought, cost ${b}`, s => d(2)(s.byCost[i]))),
  ]
  const ids = [...new Set([...Object.keys(cand.buys), ...Object.keys(field.buys)])]
  const diff = ids.map(id => ({ id, a: cand.buys[id] ?? 0, b: field.buys[id] ?? 0 })).sort((x, y) => (y.a - y.b) - (x.a - x.b))
  const list = (xs: typeof diff) => xs.map(x => `- ${nameOf(x.id)}: ${x.a.toFixed(2)} a game (${fieldName} ${x.b.toFixed(2)})`)
  // by hero, where there are few enough to list (the base set's seven)
  const heroes = Object.keys(cand.byHero ?? {}).sort((a, b) => cand.byHero![b].fair - cand.byHero![a].fair)
  const hero = heroes.length && heroes.length <= 10 ? ['', '**By hero** (fair share: 1 is an even share of wins)', '',
    '| hero | seats | fair share | average score |', '| --- | --- | --- | --- |',
    ...heroes.map(h => { const x = cand.byHero![h]; return `| ${h} | ${x.seats} | ${x.fair.toFixed(2)} | ${x.score.toFixed(1)} |` })] : []
  // and how much each plays its own way
  const hs = hero.length ? heroStyles(cand.byHero!) : {}
  const styled = heroes.filter(h => hs[h])
  const mean = styled.reduce((a, h) => a + hs[h].shared, 0) / Math.max(1, styled.length)
  const tp = (h: string, t: string) => pct(hs[h].types[t] ?? 0)
  const own = styled.length > 1 ? ['', `**Hero styles** (shared: how much of a hero's buying matches the heroes' average; 100% every hero alike). Mean ${pct(mean)} shared`, '',
    '| hero | shared | Equipment | Villains | Heroes | Super Powers | Locations |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...[...styled].sort((a, b) => hs[a].shared - hs[b].shared).map(h => `| ${h} | ${pct(hs[h].shared)} | ${tp(h, 'equipment')} | ${tp(h, 'villain')} | ${tp(h, 'hero')} | ${tp(h, 'superPower')} | ${tp(h, 'location')} |`)] : []
  return [...lines, ...hero, ...own, '', `**Buys more than ${fieldName}:**`, ...list(diff.slice(0, 10).filter(x => x.a > x.b)), '', `**Buys less than ${fieldName}:**`, ...list(diff.slice(-10).reverse().filter(x => x.a < x.b))].join('\n')
}
