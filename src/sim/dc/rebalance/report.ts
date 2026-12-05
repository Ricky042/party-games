// The tuner's written outputs: a round's summary.md and the final report.md. Pure: state in, text out.
import type { Change, Judge, RoundProg, State } from './state'
import type { Cand } from './ladder'
import type { Paired } from './paired'
import type { Summary } from './objective'

export interface Final {
  holdout: Partial<Record<Judge, { orig: Summary; comp: Summary; paired: Paired }>>
  loo: { id: string; label: string; mean: number; se: number }[]
  skill: { orig: number; comp: number; warn: boolean } | null
}

const f = (x: number, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : '-')
const sgn = (x: number, d = 3) => (x > 0 ? '+' : '') + f(x, d)

export function renderRoundSummary(round: number, prog: RoundProg, cands: readonly (Cand & { key: string })[], merged: readonly Change[]): string {
  const L = [`# Round ${round}`, '', `${cands.length} candidates, ${prog.keep1?.length ?? 0} kept after racing 1, ${prog.keep2?.length ?? 0} after racing 2, ${prog.passA?.length ?? 0} passed judge A, ${prog.accepted?.length ?? 0} passed both.`, '']
  if (merged.length) { L.push('Merged:'); for (const m of merged) L.push(`- ${m.label}: A ΔJ ${sgn(m.aDJ, 4)} (z ${f(m.aZ, 2)})${m.bDJ === null ? '' : `, B ΔJ ${sgn(m.bDJ, 4)} (z ${f(m.bZ ?? 0, 2)})`}`) }
  else L.push('Nothing merged.')
  L.push('', '| candidate | A ΔJ | A z | B ΔJ | B z | guards |', '| --- | --- | --- | --- | --- | --- |')
  for (const k of prog.keep2 ?? []) {
    const c = cands.find(x => x.key === k), a = prog.resA?.[k], b = prog.resB?.[k]
    if (!c || !a) continue
    L.push(`| ${c.label} | ${sgn(a.res.mean, 4)} | ${f(a.res.z, 2)} | ${b?.res ? sgn(b.res.mean, 4) : '-'} | ${b?.res ? f(b.res.z, 2) : '-'} | ${[...a.guards, ...(b?.guards ?? [])].join(', ') || '-'} |`)
  }
  return L.join('\n') + '\n'
}

/** `Zamaron: cost 5→6`: the card's name and the change without its rung prefix (rule levers keep their label). */
export const changeName = (id: string, label: string, nameOf: (cardId: string) => string): string => {
  const card = id.split('|')[0]
  const what = label.replace(/^(cost|number|line|makeover):/, '')
  if (card === 'rule') return label
  let name = card
  try { name = nameOf(card) } catch { /* not a card */ }
  return `${name}: ${what}`
}

export function renderReport(s: State, fin: Final | null, textOf: (id: string) => { before: string; after: string }, nameOf: (cardId: string) => string = id => id): string {
  const L: string[] = ['# Rebalance report', '', `${s.history.length} rounds, ${s.changes.length} accepted changes, ${(s.usedMs / 3_600_000).toFixed(1)} hours worked.`, '']
  const ci = (p: Paired) => `${sgn(p.mean, 4)} (95% CI ${sgn(p.mean - 1.96 * p.se, 4)} to ${sgn(p.mean + 1.96 * p.se, 4)})`
  L.push('## J, before and after (hold-out deals, lower is better)', '')
  if (fin && Object.keys(fin.holdout).length) {
    L.push('| judge | J before | J after | paired ΔJ |', '| --- | --- | --- | --- |')
    for (const [j, h] of Object.entries(fin.holdout)) if (h) L.push(`| ${j} | ${f(h.orig.j)} | ${f(h.comp.j)} | ${ci(h.paired)} |`)
    L.push('', '### The parts, judge A', '', '| part | before | after |', '| --- | --- | --- |')
    const h = fin.holdout.A
    if (h) for (const [k, n] of [['spread', 'spread'], ['lead', 'early lead'], ['leadWin', 'early-power leader wins %'], ['spendWin', 'early-spend leader wins %'], ['fl', '(1st-last)/1st'], ['bad', 'stall+error'], ['pk', 'peak power'], ['heroSd', 'hero lift spread'], ['seatSpread', 'seat spread']] as const) L.push(`| ${n} | ${f(h.orig[k])} | ${f(h.comp[k])} |`)
  } else if (!s.changes.length) L.push('No change was accepted, so no hold-out was played.')
  else L.push('The hold-out did not run (the run was stopped before it finished). Run the same command again to play it.')
  for (const j of s.config.judges) if (fin && Object.keys(fin.holdout).length && !fin.holdout[j]) L.push(`The hold-out for judge ${j} did not run.`)
  L.push('', '## Card viability', '')
  const hv = fin?.holdout.A
  if (hv) {
    L.push('| | before | after |', '| --- | --- | --- |',
      `| V, how uneven the cards' strengths are | ${f(hv.orig.v)} | ${f(hv.comp.v)} |`,
      `| D, how far cards sit under 10% bought | ${f(hv.orig.dv)} | ${f(hv.comp.dv)} |`,
      `| cards bought under 10% of the times they were a buy | ${hv.orig.dead} of ${hv.orig.deadOf} | ${hv.comp.dead} of ${hv.comp.deadOf} |`)
    const touched = [...new Set(s.changes.map(c => c.card).filter((x): x is string => !!x))]
    if (touched.length) {
      L.push('', '| card | bought when offered, before | after | strength, before | after |', '| --- | --- | --- | --- | --- |')
      for (const id of touched) L.push(`| ${nameOf(id)} | ${f(hv.orig.bwo[id] ?? 0, 2)} | ${f(hv.comp.bwo[id] ?? 0, 2)} | ${f(hv.orig.str[id] ?? 1, 2)} | ${f(hv.comp.str[id] ?? 1, 2)} |`)
    }
  } else L.push(s.changes.length ? 'Not measured: the hold-out did not run.' : 'Nothing was accepted, so nothing changed.')
  L.push('', '## Accepted changes', '')
  if (!s.changes.length) L.push('None.')
  for (const ch of s.changes) {
    const loo = fin?.loo.find(x => x.id === (ch.card ?? ch.id))
    L.push(`- **${changeName(ch.id, ch.label, nameOf)}** (round ${ch.round}): A ΔJ ${sgn(ch.aDJ, 4)} z ${f(ch.aZ, 2)}${ch.bDJ === null ? '' : `, B ΔJ ${sgn(ch.bDJ, 4)} z ${f(ch.bZ ?? 0, 2)}`}${loo ? `; the card taken back to its printed text costs ${sgn(loo.mean, 4)} ± ${f(loo.se, 4)}` : ''}`)
    if (ch.card) { const t = textOf(ch.card); L.push(`  - was: ${t.before}`, `  - now: ${t.after}`) }
  }
  const rules = s.changes.filter(c => !c.card)
  if (rules.length) { L.push('', '## Rule levers', ''); for (const r of rules) L.push(`- ${r.label}`) }
  L.push('', '## Rejected', '')
  const rej = s.rejected.slice(-60)
  if (!rej.length) L.push('None.')
  for (const r of rej) L.push(`- r${r.round} ${changeName(r.id, r.label, nameOf)}: ${r.reason}`)
  const wanted = Object.values(s.ladders).filter(l => l.status === 'wanted')
  L.push('', '## Makeovers wanted', '')
  if (!wanted.length) L.push('None.')
  for (const l of wanted) L.push(`- ${l.id}: the cost, number and line changes are used up; it needs a hand-written rework (reworks.json).`)
  const groups = Math.min(16, new Set(s.changes.map(c => c.card ?? c.id)).size)
  if (fin && s.changes.length && fin.loo.length < groups) L.push('', fin.loo.length ? `Leave-one-out ran for ${fin.loo.length} of ${groups} cards.` : 'Leave-one-out did not run, so the changes above have no per-card cost.')
  L.push('', '## Skill check', '')
  if (!s.changes.length) L.push('Not needed: nothing was accepted.')
  else if (fin?.skill) L.push(`The Champion at a table of Hard bots: lift ${f(fin.skill.orig, 2)} before, ${f(fin.skill.comp, 2)} after.${fin.skill.warn ? ' WARNING: the lift over 1.0 dropped by more than 20%; the patch may flatten skill.' : ''}`)
  else L.push('The skill check did not run.')
  return L.join('\n') + '\n'
}
