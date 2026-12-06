// The scorecard in words (markdown). Plain language first, numbers second; the same text feeds the dashboard and the patch report.
import type { Delta, Goal, Scorecard } from './scorecard'

const GOALS: [Goal, string, string][] = [
  ['skill', '1. Skill, not luck', 'The better player should win much more often; the deck and the market rows should not decide it.'],
  ['comeback', '2. Comebacks', 'A player who falls behind early can still win; a lead should not snowball.'],
  ['strategy', '3. Every strategy can win', 'Every Corps and keyword plan should be worth picking, with no build that is always right.'],
  ['cards', '3b. Every card is worth picking', 'Nearly every card should get bought when it is on offer.'],
  ['health', 'Health', 'Length, seats, stalls.'],
]
const MARK = { good: 'GOOD ', watch: 'WATCH', bad: 'BAD  ' } as const

export function renderScorecardMd(sc: Scorecard, deltas?: Delta[]): string {
  const out: string[] = [`# War of Light scorecard (${sc.pool === 'balanced' ? 'Balanced' : 'as printed'})`, '', `Played ${Object.entries(sc.games).map(([k, v]) => `${k} ${v}`).join(', ')} games. ${sc.at}`, '']
  for (const [goal, title, blurb] of GOALS) {
    out.push(`## ${title}`, `_${blurb}_`, '')
    for (const l of sc.lines.filter(x => x.goal === goal)) {
      const d = deltas?.find(x => x.key === l.key)
      out.push(`- **${MARK[l.status]}** ${l.label}: **${l.value.toFixed(2)}**${l.se ? ` ±${(1.96 * l.se).toFixed(2)}` : ''}${d ? ` (was ${d.before.toFixed(2)}: ${d.verdict})` : ''}`, `  ${l.words}${l.note ? ` _(${l.note})_` : ''}`)
    }
    out.push('')
  }
  out.push('## Corps', '', '| Corps | win lift | range | games | |', '|---|---|---|---|---|')
  for (const c of sc.tables.corps) out.push(`| ${c.name} | ${c.lift.toFixed(2)} | ${c.lo.toFixed(2)}–${c.hi.toFixed(2)} | ${c.games} | ${c.flag === 'ok' ? '' : c.flag.toUpperCase()} |`)
  out.push('', '## Keyword plans (one Master seat on the plan against open Masters)', '', '| plan | win lift | range | games | |', '|---|---|---|---|---|')
  for (const c of sc.tables.plans) out.push(`| ${c.name} | ${c.lift.toFixed(2)} | ${c.lo.toFixed(2)}–${c.hi.toFixed(2)} | ${c.games} | ${c.flag === 'ok' ? '' : c.flag.toUpperCase()} |`)
  const top = sc.tables.cards.slice(0, 8), bot = sc.tables.cards.slice(-8)
  out.push('', '## Cards: strongest and weakest (strength 1.0 is even)', '', '| card | strength | bought when offered | offers |', '|---|---|---|---|')
  for (const c of [...top, ...bot]) out.push(`| ${c.id} | ${c.str.toFixed(2)} | ${(100 * c.rate).toFixed(0)}% | ${c.off} |`)
  return out.join('\n') + '\n'
}
