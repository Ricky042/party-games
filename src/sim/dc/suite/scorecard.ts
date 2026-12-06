// The balance scorecard: every measure of the three goals as one line with a value, its range, a verdict and plain words.
// Pure: designs' rows in, a JSON-able Scorecard out. A line is GOOD, WATCH or BAD against a target; a patch is read as the same
// scorecard beside the baseline's (`compare`). Targets are the user's three goals in numbers; where there is no principled number
// (the skill gap, the luck share) the target is a guess, said so in the line's `note`, and the comparison against the baseline is
// what counts.
import type { Row } from '../pool'
import { vdOf } from '../rebalance/objective'
import { byCountHead, cardLock, cardTable, comebacks, dealShares, health, openingExplains, oddsCurves, roundRobin, skillGap, strategies, type CardLock, type Est, type StrategyLine } from './metrics'

export type Status = 'good' | 'watch' | 'bad'
export type Goal = 'skill' | 'comeback' | 'strategy' | 'cards' | 'health'

export interface Line {
  key: string
  goal: Goal
  label: string
  value: number
  se: number
  n: number
  /** which way is better */
  better: 'higher' | 'lower' | 'near'
  /** the value at or past which the line is good / bad (for 'near': the distance from `centre`) */
  good: number
  bad: number
  centre?: number
  status: Status
  /** what it means for the game, in plain words */
  words: string
  /** where the target comes from, when it is a judgement call */
  note?: string
}

export interface Designs {
  /** Champion self-play with the win-chance curve (Task.curve 2), detail 2 */
  champ: Row[]
  /** Master and three Hard bots, every deal played with each player in each seat (Task.rot): the luck and skill split, and Master's skill gap */
  rot: Row[]
  /** Champion alone against Master */
  skillC: Row[]
  /** each plan played by one seat against open Masters */
  plans: Row[]
}

export interface Scorecard {
  version: 1
  at: string
  pool: string
  games: Record<keyof Designs, number>
  lines: Line[]
  tables: {
    cards: { id: string; str: number; rate: number; off: number; eb: number }[]
    cardLock: CardLock[]
    corps: StrategyLine[]
    plans: StrategyLine[]
    rr: { names: string[]; lift: (number | null)[][]; games: number[][]; beatsAll: string[] }
    curves: { lead: number[]; last: number[]; n: number }
    seatLift: Record<number, number[]>
  }
}

function status(v: number, better: Line['better'], good: number, bad: number, centre = 0): Status {
  if (better === 'higher') return v >= good ? 'good' : v < bad ? 'bad' : 'watch'
  if (better === 'lower') return v <= good ? 'good' : v > bad ? 'bad' : 'watch'
  const d = Math.abs(v - centre)
  return d <= good ? 'good' : d > bad ? 'bad' : 'watch'
}

const pct = (x: number, d = 0) => `${(100 * x).toFixed(d)}%`
const x2 = (x: number) => x.toFixed(2)

function line(o: Omit<Line, 'status'> & { status?: Status }): Line {
  return { ...o, status: o.status ?? status(o.value, o.better, o.good, o.bad, o.centre) }
}

const fromEst = (e: Est) => ({ value: e.value, se: e.se, n: e.n })

export function buildScorecard(d: Designs, pool: string): Scorecard {
  const lines: Line[] = []
  const all = [...d.champ, ...d.rot]
  const addEst = (key: string, goal: Goal, label: string, e: Est, rest: Omit<Line, 'key' | 'goal' | 'label' | 'value' | 'se' | 'n' | 'status'> & { status?: Status }) => lines.push(line({ key, goal, label, ...fromEst(e), ...rest }))

  // ── SKILL ──
  const sm = skillGap(d.rot, 'M').head, sc = skillGap(d.skillC, 'A').head
  addEst('skillM', 'skill', 'Skill gap: Master v Hard', sm, { better: 'higher', good: 0.3, bad: 0.15,
    words: `Master wins ${pct(0.25 + 0.75 * sm.value)} of 4-player games against three Hard bots (fair is 25%). The better player should win much more often; ${pct(sm.value)} of the way from "fair" to "always".`, note: 'target is a guess: 30% or more' })
  addEst('skillC', 'skill', 'Skill gap: Champion v Master', sc, { better: 'higher', good: 0.2, bad: 0.08,
    words: `The Champion net against three Masters: ${pct(0.25 + 0.75 * sc.value)} of 4-player games (fair is 25%). Skill still pays at the top.`, note: 'target is a guess: 20% or more' })
  const sh = dealShares(d.rot)
  addEst('luck', 'skill', 'Deal and seat: share of who wins', sh.head.luck, { better: 'lower', good: 0.15, bad: 0.3,
    words: `Every deal replayed with each player in each seat: ${pct(sh.head.luck.value)} of the difference in results comes from the deal and the seat (the order of the decks and the market, and turn order) whoever sits there; ${pct(sh.head.skill.value)} comes from who is playing; ${pct(sh.head.rest.value)} is the rest (this player in this seat on this deal).`, note: 'target is a guess: 15% or less' })
  addEst('skillShare', 'skill', 'Players: share of who wins', sh.head.skill, { better: 'higher', good: 0.3, bad: 0.12,
    words: `How much of who wins is down to which bot is playing (a Master among three Hard bots), wherever it sits: ${pct(sh.head.skill.value)}. Higher is a more skilful game.`, note: 'target is a guess: 30% or more' })
  const op = openingExplains(d.champ)
  addEst('opening', 'skill', 'What the opening hand decides', op.head, { better: 'lower', good: 0.02, bad: 0.06,
    words: `The first hands, the seat and the first Line-Up explain ${pct(op.head.value, 1)} of who wins. Near zero means a bad opening hand does not lose you the game.` })

  // ── COMEBACKS ──
  const cb = comebacks(d.champ).head
  addEst('lastAtHalf', 'comeback', 'Last place at halfway still wins', cb.lastAtHalf, { better: 'higher', good: 0.5, bad: 0.25,
    words: `The player in last place at the halfway point wins ${pct(cb.lastAtHalf.value * 0.25)} of 4-player games (a fair share is 25%; ${x2(cb.lastAtHalf.value)}× fair). Higher means comebacks happen.`, note: 'target: at least half a fair share' })
  addEst('leaderAtHalf', 'comeback', 'Leader at halfway wins', cb.leaderAtHalf, { better: 'lower', good: 1.8, bad: 2.4,
    words: `Whoever leads at the halfway point wins ${pct(cb.leaderAtHalf.value * 0.25)} of 4-player games (fair is 25%). Lower means a lead does not snowball.`, note: 'target: under 1.8× fair' })
  addEst('leaderAt30', 'comeback', 'Leader at 30% wins', cb.leaderAt30, { better: 'lower', good: 1.5, bad: 2.0,
    words: `The player ahead after the first third wins ${pct(cb.leaderAt30.value * 0.25)} of 4-player games. An early lead should be worth little.` })
  addEst('leadChanges', 'comeback', 'Lead changes per game', cb.leadChanges, { better: 'higher', good: 3, bad: 1.5,
    words: `The lead changes hands ${x2(cb.leadChanges.value)} times a game on average. More means the game stays open.`, note: 'target is a guess: 3 or more' })
  addEst('decidedAt', 'comeback', 'How late the game is decided', cb.decidedAt, { better: 'higher', good: 0.7, bad: 0.5,
    words: `The eventual winner takes the lead for good ${pct(cb.decidedAt.value)} of the way through. Later means more of the game matters.`, note: 'target is a guess: 70% or later' })
  if (cb.decidedOdds) addEst('decidedOdds', 'comeback', 'Win chance settles (net)', cb.decidedOdds, { better: 'higher', good: 0.7, bad: 0.5,
    words: `By the Champion net's own win-chance read, the winner's chance is at 80% or more for good from ${pct(cb.decidedOdds.value)} of the way through.` })

  // ── STRATEGIES ──
  const corps = strategies(d.champ.concat(d.rot).map(r => ({ ...r, s: r.s.map(s => ({ ...s, b: s.h })) })))
  const plans = strategies(d.plans, undefined).filter(p => p.name !== 'open')
  const worst = (xs: StrategyLine[]) => (xs.length ? Math.max(...xs.map(x => Math.abs(x.lift - 1))) : 0)
  const flagged = (xs: StrategyLine[]) => xs.filter(x => x.flag !== 'ok').length
  lines.push(line({ key: 'corps', goal: 'strategy', label: 'Corps balance (widest gap from fair)', value: worst(corps), se: 0, n: corps.length, better: 'near', centre: 0, good: 0.15, bad: 0.3,
    words: `Each commander played in open games. The furthest from a fair win rate is ${pct(worst(corps))} off${corps.length ? ` (${corps[0].name} ${x2(corps[0].lift)}×, ${corps[corps.length - 1].name} ${x2(corps[corps.length - 1].lift)}×)` : ''}; ${flagged(corps)} are clearly too strong or too weak.`, note: 'target: within 15% of fair' }))
  lines.push(line({ key: 'plans', goal: 'strategy', label: 'Keyword plans (widest gap from fair)', value: worst(plans), se: 0, n: plans.length, better: 'near', centre: 0, good: 0.15, bad: 0.3,
    words: `Ten plans (a colour, Madness, thinning, Attacks, early Victory Points), each forced on one bot against open play. Widest gap from fair: ${pct(worst(plans))}${plans[0] ? ` (best ${plans[0].name} ${x2(plans[0].lift)}×)` : ''}; ${flagged(plans)} are clearly too strong or too weak.`, note: 'target: within 15% of fair' }))
  const rr = roundRobin(d.champ.concat(d.rot).map(r => ({ ...r, s: r.s.map(s => ({ ...s, b: s.h })) })), corps.map(c => c.name))
  lines.push(line({ key: 'beatsAll', goal: 'strategy', label: 'Corps that beat every other Corps', value: rr.beatsAll.length, se: 0, n: rr.names.length, better: 'lower', good: 0, bad: 1,
    words: rr.beatsAll.length ? `${rr.beatsAll.join(', ')} beat every other Corps head to head: a build that is always right.` : 'No Corps beats all the others head to head.' }))

  // ── CARDS ──
  const cards = cardTable(all)
  const vd = vdOf(cards)
  const alive = vd.cards ? 1 - vd.dead / vd.cards : 1
  lines.push(line({ key: 'alive', goal: 'cards', label: 'Cards worth buying', value: alive, se: 0, n: vd.cards, better: 'higher', good: 0.9, bad: 0.8,
    words: `${vd.cards - vd.dead} of ${vd.cards} main-deck cards are bought at least 10% of the times they are a legal, affordable buy; ${vd.dead} are nearly dead.` }))
  lines.push(line({ key: 'spread', goal: 'cards', label: 'How uneven the cards are', value: vd.v, se: 0, n: vd.cards, better: 'lower', good: 0.1, bad: 0.2,
    words: `Card strength (win lift of buying it early) varies by ${pct(vd.v, 1)} between cards, weighted by how often they are on offer. Lower means every card is about as good as the rest.`, note: 'target is a guess: under 10%' }))

  // ── HEALTH ──
  const h = health(d.champ)
  addEst('rounds', 'health', 'Game length (rounds)', h.rounds, { better: 'near', centre: 14, good: 4, bad: 8,
    words: `Games last ${h.rounds.value.toFixed(1)} rounds on average.`, note: 'no target: watch it against the baseline' })
  addEst('seatSkew', 'health', 'Seat advantage', h.seatSkew, { better: 'lower', good: 0.08, bad: 0.15,
    words: `The most helped (or hurt) turn position wins ${pct(h.seatSkew.value)} more (or less) often than fair, at 2, 3, 4 and 5 players together.` })
  addEst('stalls', 'health', 'Stalled games', h.stalls, { better: 'lower', good: 0.001, bad: 0.01,
    words: `${pct(h.stalls.value, 1)} of games stall (no one can finish).` })
  addEst('bigTurns', 'health', 'Huge turns', h.bigTurns, { better: 'lower', good: 0.25, bad: 0.5,
    words: `${pct(h.bigTurns.value)} of seats had a 25-Power or 15-card turn: long chains that are slow to play and hard to follow.` })

  const num = (rs: Row[]) => rs.length
  return {
    version: 1, at: new Date().toISOString(), pool,
    games: { champ: num(d.champ), rot: num(d.rot), skillC: num(d.skillC), plans: num(d.plans) },
    lines,
    tables: {
      cards: Object.entries(cards).map(([id, c]) => ({ id, str: c.str, rate: c.rate, off: c.off, eb: c.eb })).sort((a, b) => b.str - a.str),
      cardLock: cardLock(d.champ).slice(0, 12).concat(cardLock(d.champ).slice(-6)),
      corps, plans,
      rr: { names: rr.names, lift: rr.lift.map(r => r.map(v => (Number.isFinite(v) ? Math.round(v * 100) / 100 : null))), games: rr.games, beatsAll: rr.beatsAll },
      curves: oddsCurves(d.champ),
      seatLift: h.seatLift,
    },
  }
}

export interface Delta { key: string; label: string; before: number; after: number; change: number; se: number; verdict: 'better' | 'worse' | 'same'; words: string }

/** The patch's scorecard beside the baseline's: each line, whether it moved the right way by more than its noise, in words. */
export function compare(base: Scorecard, cand: Scorecard): Delta[] {
  const out: Delta[] = []
  for (const c of cand.lines) {
    const b = base.lines.find(l => l.key === c.key)
    if (!b) continue
    const change = c.value - b.value
    const se = Math.sqrt(b.se ** 2 + c.se ** 2)
    const dir = c.better === 'higher' ? 1 : c.better === 'lower' ? -1 : (Math.abs(c.value - (c.centre ?? 0)) < Math.abs(b.value - (c.centre ?? 0)) ? 1 : -1) * Math.sign(change || 1)
    const signif = se > 0 ? Math.abs(change) > 1.96 * se : Math.abs(change) > 0.05 * Math.max(Math.abs(b.value), 0.01)
    const verdict = !signif ? 'same' : dir * change > 0 ? 'better' : 'worse'
    out.push({ key: c.key, label: c.label, before: b.value, after: c.value, change, se, verdict,
      words: verdict === 'same' ? `${c.label}: no clear change (${b.value.toFixed(2)} to ${c.value.toFixed(2)}).` : `${c.label}: ${verdict} (${b.value.toFixed(2)} to ${c.value.toFixed(2)}).` })
  }
  return out
}

export const _byCountHead = byCountHead
