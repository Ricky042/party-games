// The champion loop's rules and its progress page (the lab's `climb` stage: lab.ts). Pure: no files, no games.
//   Each generation: explore (self-play of the champion, a share of its buys at random, its answers nudged), fit a
//   candidate, the gate (candidate against champion, mirrored, in up to two looks), the hall of fame (it must not lose to
//   older champions), then promote it or not. A promoted champion is measured on fixed deals against the shipped Expert
//   and hard-v0 (the yardstick), which selection never sees.
import type { AnswerParams } from '../../utils/dc/bots/answers'
import { ANSWER_KEYS } from './answerSearch'
import type { Lift } from './stats'

export type Step = 'explore' | 'gate' | 'gate2' | 'hof' | 'yard' | 'done'
/** average final score (VP) of the seat measured and of the other seats at its tables */
export interface VpLite { me: number; field: number }
export interface LiftLite { headline: number; se: number; games: number; vp?: VpLite }
export interface ChampionEntry { id: string; file: string; gen: number; at: string; answers: AnswerParams; yard?: { expert: LiftLite; hard: LiftLite } }
export interface GenRecord {
  gen: number
  at: string
  champion: string
  verdict: 'promoted' | 'rejected:gate' | 'rejected:hof'
  newChampion?: string
  decisions: number
  gate: LiftLite & { looks: 1 | 2 }
  hof: { vs: string; headline: number; se: number }[]
  moved: Record<string, [number, number]>
  grad: { key: string; effect: number; se: number; t: number }[]
  /** the champion standing after this generation, on the yardstick */
  yard?: { expert: LiftLite; hard: LiftLite }
  minutes: number
}

export const lite = (l: Lift): LiftLite => ({ headline: +l.headline.toFixed(4), se: +l.se.toFixed(4), games: l.games })

/** Promotion: a clear win over the champion. z 2.24 a look (about 2.5% false promotions over both looks), at least 1.02. */
export const GATE = { z: 2.24, minLift: 1.02, failBelow: 1.03 }
export function gateVerdict(l: LiftLite, look: 1 | 2): 'pass' | 'fail' | 'more' {
  if (l.headline - GATE.z * l.se > 1 && l.headline >= GATE.minLift) return 'pass'
  if (look === 2) return 'fail'
  // it can't be a meaningful win: stop now
  if (l.headline + 1.96 * l.se < GATE.failBelow) return 'fail'
  return 'more'
}
/** The hall of fame vetoes a candidate that clearly loses to an older champion. */
export const hofOk = (l: { headline: number; se: number }) => l.headline + 1.96 * l.se >= 1

/** Up to `size` older champions: the one before the current, the first, and the middle of the line. */
export function hofPick(champs: ChampionEntry[], current: string, size = 3): ChampionEntry[] {
  const older = champs.filter(c => c.id !== current)
  if (!older.length || size <= 0) return []
  const pick = [older[older.length - 1], older[0], older[Math.floor((older.length - 1) / 2)]]
  const out: ChampionEntry[] = []
  for (const c of pick) if (!out.some(x => x.id === c.id)) out.push(c)
  return out.slice(0, size)
}

const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : '–')
const ci = (l?: LiftLite) => (l ? `${f2(l.headline)} (${f2(l.headline - 1.96 * l.se)}–${f2(l.headline + 1.96 * l.se)})` : '–')

/** The champion standing at each generation and its yardstick (carried forward from its promotion). */
function standing(gens: GenRecord[], champs: ChampionEntry[]) {
  const c0 = champs[0]
  let yard = c0?.yard
  return gens.map(g => { if (g.yard) yard = g.yard; return { gen: g.gen, yard } })
}

export function progressMd(gens: GenRecord[], champs: ChampionEntry[], defaults: AnswerParams): string {
  const cur = champs[champs.length - 1]
  const lines = [
    '# The champion loop',
    '',
    `${gens.length} generation${gens.length === 1 ? '' : 's'}, ${champs.length} champion${champs.length === 1 ? '' : 's'}${cur ? ` (now ${cur.id}, from generation ${cur.gen})` : ''}. Lift is win share × players: 1.00 is an even share; intervals 95%.`,
    '',
    `**The yardstick** (the champion alone at tables of the shipped Expert, and of hard-v0, on the same fixed deals each time): ${champs.map(c => `${c.id} ${ci(c.yard?.expert)} / ${ci(c.yard?.hard)}`).join(' · ') || '–'}`,
    '',
  ]
  if (cur) {
    const diff = ANSWER_KEYS.filter(k => cur.answers[k] !== defaults[k]).map(k => `${k} ${defaults[k]} → ${cur.answers[k]}`)
    lines.push(`**The champion's answers** against the defaults: ${diff.length ? diff.join(', ') : 'unchanged'}`, '')
  }
  lines.push('| gen | verdict | candidate v champion | looks | worst v hall of fame | champion after | v Expert | v hard-v0 | answers moved | min |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |')
  const st = standing(gens, champs)
  gens.forEach((g, i) => {
    const worst = g.hof.length ? g.hof.reduce((a, b) => (b.headline < a.headline ? b : a)) : undefined
    const after = g.newChampion ?? g.champion
    lines.push(`| ${g.gen} | ${g.verdict} | ${ci(g.gate)} | ${g.gate.looks} | ${worst ? `${f2(worst.headline)} v ${worst.vs}` : '–'} | ${after} | ${ci(st[i].yard?.expert)} | ${ci(st[i].yard?.hard)} | ${Object.entries(g.moved).map(([k, [a, b]]) => `${k} ${a}→${b}`).join(', ') || '–'} | ${Math.round(g.minutes)} |`)
  })
  return lines.join('\n') + '\n'
}

/** One page, no scripts from elsewhere: the champion against the yardstick by generation, each gate, the answers. */
export function progressHtml(gens: GenRecord[], champs: ChampionEntry[]): string {
  const W = 640, H = 220, L = 44, R = 12, T = 14, B = 26
  const st = standing(gens, champs)
  const xs = gens.length ? gens.map(g => g.gen) : [0]
  const x0 = 0, x1 = Math.max(1, ...xs)
  const X = (g: number) => L + ((g - x0) / Math.max(1, x1 - x0)) * (W - L - R)
  const pts = [{ gen: 0, yard: champs[0]?.yard }, ...st]
  const ys: number[] = [1]
  for (const p of pts) for (const k of ['expert', 'hard'] as const) { const l = p.yard?.[k]; if (l) ys.push(l.headline - 1.96 * l.se, l.headline + 1.96 * l.se) }
  for (const g of gens) ys.push(g.gate.headline - 1.96 * g.gate.se, g.gate.headline + 1.96 * g.gate.se)
  const lo = Math.min(...ys) - 0.05, hi = Math.max(...ys) + 0.05
  const Y = (v: number) => T + (1 - (v - lo) / Math.max(1e-6, hi - lo)) * (H - T - B)
  const axis = (label: string) => {
    const ticks: string[] = []
    const step = hi - lo > 1 ? 0.25 : 0.1
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(`<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="grid"/><text x="${L - 6}" y="${Y(v) + 4}" class="tick" text-anchor="end">${v.toFixed(2)}</text>`)
    const gx = gens.map(g => `<text x="${X(g.gen)}" y="${H - 8}" class="tick" text-anchor="middle">${g.gen}</text>`).join('')
    return `${ticks.join('')}<line x1="${L}" x2="${W - R}" y1="${Y(1)}" y2="${Y(1)}" class="even"/>${gx}<text x="${L}" y="${T - 2}" class="tick">${label}</text>`
  }
  const series = (k: 'expert' | 'hard', cls: string) => {
    const p = pts.filter(q => q.yard?.[k])
    if (!p.length) return ''
    const band = p.map(q => `${X(q.gen)},${Y(q.yard![k].headline + 1.96 * q.yard![k].se)}`).join(' ') + ' ' + [...p].reverse().map(q => `${X(q.gen)},${Y(q.yard![k].headline - 1.96 * q.yard![k].se)}`).join(' ')
    const line = p.map(q => `${X(q.gen)},${Y(q.yard![k].headline)}`).join(' ')
    return `<polygon points="${band}" class="band ${cls}"/><polyline points="${line}" class="line ${cls}"/>${p.map(q => `<circle cx="${X(q.gen)}" cy="${Y(q.yard![k].headline)}" r="3" class="dot ${cls}"/>`).join('')}`
  }
  const promos = gens.filter(g => g.verdict === 'promoted').map(g => `<line x1="${X(g.gen)}" x2="${X(g.gen)}" y1="${T}" y2="${H - B}" class="promo"/>`).join('')
  const gates = gens.map(g => `<line x1="${X(g.gen)}" x2="${X(g.gen)}" y1="${Y(g.gate.headline - 1.96 * g.gate.se)}" y2="${Y(g.gate.headline + 1.96 * g.gate.se)}" class="whisker"/><circle cx="${X(g.gen)}" cy="${Y(g.gate.headline)}" r="4" class="${g.verdict === 'promoted' ? 'pass' : 'fail'}"/>`).join('')
  const cur = champs[champs.length - 1]
  const rows = gens.map(g => `<tr><td>${g.gen}</td><td class="${g.verdict === 'promoted' ? 'ok' : ''}">${g.verdict}</td><td>${ci(g.gate)}</td><td>${g.newChampion ?? g.champion}</td><td>${Object.entries(g.moved).map(([k, [a, b]]) => `${k} ${a}→${b}`).join(', ') || '–'}</td><td>${Math.round(g.minutes)}</td></tr>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Champion loop</title>
<style>
:root{--bg:#fbfaf7;--fg:#1d1d1b;--mute:#77746c;--grid:#e6e3dc;--a:#2b6cb0;--b:#b7791f;--ok:#2f855a;--no:#a0a0a0}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#17181a;--fg:#ecebe7;--mute:#9a978f;--grid:#2c2d30;--a:#63a4ff;--b:#f0b545;--ok:#5fcf8f;--no:#666}}
body{background:var(--bg);color:var(--fg);font:14px/1.45 system-ui,sans-serif;margin:0;padding:16px;max-width:720px}
h1{font-size:20px;margin:0 0 4px}p{color:var(--mute);margin:4px 0 12px}svg{width:100%;height:auto;display:block;margin:4px 0 18px}
.grid{stroke:var(--grid)}.even{stroke:var(--mute);stroke-dasharray:4 3}.tick{fill:var(--mute);font-size:10px}
.line{fill:none;stroke-width:2}.band{opacity:.15;stroke:none}.expert{stroke:var(--a);fill:var(--a)}.hard{stroke:var(--b);fill:var(--b)}
.dot{stroke:none}.promo{stroke:var(--ok);opacity:.35}.whisker{stroke:var(--mute)}.pass{fill:var(--ok)}.fail{fill:var(--bg);stroke:var(--no);stroke-width:1.5}
table{border-collapse:collapse;width:100%;font-size:12px}td,th{padding:4px 6px;border-bottom:1px solid var(--grid);text-align:left}.ok{color:var(--ok);font-weight:600}
.key span{display:inline-block;width:10px;height:10px;border-radius:5px;margin:0 4px 0 10px;vertical-align:-1px}
</style></head><body>
<h1>The champion loop</h1>
<p>${gens.length} generations, ${champs.length} champions${cur ? `; now ${cur.id}` : ''}. Lift = win share × players (1.00 is even).</p>
<div class="key">The champion alone against <span style="background:var(--a)"></span>the shipped Expert <span style="background:var(--b)"></span>hard-v0 (fixed deals; green lines: promotions)</div>
<svg viewBox="0 0 ${W} ${H}">${axis('champion v yardstick')}${promos}${series('hard', 'hard')}${series('expert', 'expert')}</svg>
<div class="key">Each generation's candidate against its champion (filled: promoted)</div>
<svg viewBox="0 0 ${W} ${H}">${axis('candidate v champion')}${gates}</svg>
<table><tr><th>gen</th><th>verdict</th><th>v champion</th><th>champion after</th><th>answers moved</th><th>min</th></tr>${rows}</table>
</body></html>
`
}
