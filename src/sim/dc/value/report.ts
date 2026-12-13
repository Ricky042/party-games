// The card value ledger written up (docs/sim.md, "The card value ledger"): rates, every card's PE per play by phase and
// against the cost curve, the ramp, what each card's value is made of, and the checks.
import { table } from '../stats'
import { SCORE_TIERS, TIERS, UNVALUED, type CardValue, type ValueResult } from './valuate'

const f = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : '—')
const sg = (x: number, d = 2) => (Number.isFinite(x) ? (x >= 0 ? '+' : '') + x.toFixed(d) : '—')

export function valueMd(r: ValueResult, meta: { bots?: string; minutes?: number } = {}): string {
  const out: string[] = []
  const byN = Object.entries(r.byN).map(([n, g]) => `${g} at ${n}p`).join(', ')
  out.push(`# Card value ledger (base set)`, '',
    `${r.games} games (${byN})${meta.bots ? `, bots ${meta.bots}` : ''}${meta.minutes ? `, ${f(meta.minutes, 1)} min` : ''}. ` +
    `Coverage ${f(100 * r.coverage, 1)}% of effects credited to a card; ${r.trunc} frames truncated; ${r.leak} seat-turns whose Power didn't add up; fixed point drift ${f(r.drift, 3)}.`, '',
    'PE = Power-equivalents: Power made, plus cards drawn, cards gained, cards destroyed, harm to foes and cards played through ' +
    'this one, each priced at rates measured from these games (below). A draw counts its marginal worth (that turn\'s Power per ' +
    'card); the drawn card is also credited for its own play. Foes\' losses count 1/(players − 1). Phases are thirds of each ' +
    'seat\'s own turns.', '')

  // the tier list
  const blended = r.cards.some(c => Number.isFinite(c.score))
  const rated = r.cards.filter(c => c.tier !== '—').sort((a, b) => (blended ? (b.score || -1) - (a.score || -1) : 0) || b.rating - a.rating)
  const cc = r.copyCurve
  out.push('## Tier list', '',
    'One number per card: everything a copy did over the game it was acquired in — PE made when played (and by the cards it ' +
    'played), PE of the attacks it stopped as a defence, and the VP it was worth at the end as that deck made it (Green Arrow, ' +
    'Utility Belt, Suicide Squad, Bizarro), at the market\'s late Power per VP — over what an average copy at that cost made ' +
    `(par: ${f(cc.a)} + ${f(cc.b)} × cost, R² ${f(cc.r2)}). 100 is par; 130 made 30% more than par. ` +
    `Tiers: ${TIERS.map(([t, lo], i) => (i === 0 ? `${t} ≥ ${lo}` : Number.isFinite(lo) ? `${t} ${lo}–${TIERS[i - 1][1]}` : `${t} < ${TIERS[i - 1][1]}`)).join(', ')}. ` +
    'Cards with at least 50 copies acquired. A copy bought late plays fewer times, so a card the bots buy late for its cost reads ' +
    `lower. Rating vs lift (win share of seats that owned it), rank correlation ${f(r.ratingLift)}.`, '',
    ...(blended ? ['**The tiers blend two measures** (#651). The rating above (what a copy makes for its cost) and **win impact**: at every buy ' +
      'where the card was affordable, how much more the players who took it won than those who took something else in the same spot ' +
      '(same player count, own turn 1-4 / 5-9 / 10+, same Power before the buy); +10 is a tenth more wins than a fair share. ' +
      'Win impact catches what the pricing can\'t (tempo, milling, denial) and what owning a card says about the deck. ' +
      'Score = the mean of the card\'s rank (0-100) on each; ' +
      `tiers: ${SCORE_TIERS.map(([t, lo], i) => (i === 0 ? `${t} ≥ ${lo}` : Number.isFinite(lo) ? `${t} ${lo}–${SCORE_TIERS[i - 1][1]}` : `${t} < ${SCORE_TIERS[i - 1][1]}`)).join(', ')}. ` +
      'Impact early / mid / late: bought on own turn 1-4, 5-9, 10+. Pick: of the buys where it was affordable, the share that took it.', ''] : []))
  for (const [t] of TIERS) {
    const row = rated.filter(c => c.tier === t)
    if (!row.length) continue
    out.push(`### ${t}`, '', table(['card', 'cost', ...(blended ? ['score', 'win impact', 'early', 'mid', 'late', 'pick'] : []), 'rating', 'value/copy', 'in play', 'defence', 'VP at end', 'plays/copy', 'bought turn', 'lift'],
      row.map(c => [c.name + (c.type === 'location' ? ' (Location)' : c.sv ? ' (Super-Villain)' : ''),
        `${c.cost}`, ...(blended ? [f(c.score, 0), `${sg(c.impact.all.m, 1)} ±${f(c.impact.all.se, 1)}`, sg(c.impact.t1_4.m, 0), sg(c.impact.t5_9.m, 0), sg(c.impact.t10.m, 0), f(100 * c.pick, 0) + '%'] : []), f(c.rating, 0), f(c.valuePerCopy, 1), f(c.pePerCopy, 1), c.defPerCopy ? f(c.defPerCopy, 1) : '', c.vpEnd ? `${f(c.vpEnd, 1)} (${f(c.vpPe, 1)})` : '',
        f(c.playsPerCopy, 1), f(c.acqTurn, 1), f(c.lift)])), '')
  }

  // rates
  out.push('## Rates', '')
  const turns = [1, 3, 5, 8, 11, 14, 18]
  const ns = Object.keys(r.byN).map(Number).sort()
  out.push(table(['players', ...turns.map(t => `m t${t}`), ...turns.slice(0, 4).map(t => `turns left t${t}`)],
    ns.map(n => [`${n}`, ...turns.map(t => f(r.rates.m[`${n}:${t}`])), ...turns.slice(0, 4).map(t => f(r.rates.R[`${n}:${t}`], 1))])))
  out.push('', `m = Power per card played on that own turn (a draw's worth). Power per VP on the market: early ${f(r.rates.vp.early)}, mid ${f(r.rates.vp.mid)}, late ${f(r.rates.vp.late)}. ` +
    `Heroes gave ${f(r.hero.pw)} Power and ${f(r.hero.dr)} cards a seat-game.`, '')

  // the curve
  out.push('## The cost curve (PE per play on cost, market cards)', '',
    table(['phase', 'a', 'per cost', 'R²', 'cards'], (['all', 'early', 'mid', 'late'] as const).map(p => [p, f(r.curve[p].a), f(r.curve[p].b), f(r.curve[p].r2), `${r.curve[p].n}`])), '')

  const main = r.cards.filter(c => c.type !== 'starter' && c.type !== 'weakness' && c.type !== 'location' && c.plays >= 20)
  // the ledger
  out.push('## Every card (sorted by surplus over the curve)', '',
    table(['card', 'cost', 'plays', 'early', 'mid', 'late', 'all', 'curve', 'surplus (z)', 'plays/copy', 'PE/copy', 'VP PE', 'value/cost', 'lift', 'flag'],
      main.map(c => [c.name, `${c.cost}`, `${c.plays}`, f(c.pe.early.m), f(c.pe.mid.m), f(c.pe.late.m), f(c.pe.all.m), f(c.curve.fit),
        `${sg(c.curve.surplus)} (${Number.isFinite(c.curve.z) ? f(c.curve.z, 1) : 'exact'})`, f(c.playsPerCopy, 1), f(c.pePerCopy, 1), f(c.vpPe, 1), f(c.valuePerCost), f(c.lift), c.flag ?? ''])), '')

  // ramp
  const ramp = [...main].filter(c => c.pe.early.n >= 10 && c.pe.late.n >= 10).sort((a, b) => b.ramp - a.ramp)
  const rampRow = (c: CardValue) => [c.name, `${c.cost}`, f(c.pe.t1_4.m), f(c.pe.t5_9.m), f(c.pe.t10.m), sg(c.ramp), sg(c.late.surplus)]
  out.push('## When cards are strong', '', 'Late − early PE per play. "late vs curve": surplus over the late-game cost curve.', '',
    '### Ramps up', '', table(['card', 'cost', 'turns 1-4', '5-9', '10+', 'late − early', 'late vs curve'], ramp.slice(0, 12).map(rampRow)), '',
    '### Falls off', '', table(['card', 'cost', 'turns 1-4', '5-9', '10+', 'late − early', 'late vs curve'], ramp.slice(-8).reverse().map(rampRow)), '')

  // parts
  out.push('## What the value is made of (mean PE per play)', '',
    table(['card', 'Power', 'draws', 'gains', 'thinning', 'harm to foes', 'via cards played', 'other', 'played by others'],
      main.map(c => [c.name, f(c.parts.pw), f(c.parts.dr), f(c.parts.gain), f(c.parts.thin), f(c.parts.foe), f(c.parts.via), f(c.parts.other), `${c.borrowed}`])), '')

  // locations
  const locs = r.cards.filter(c => c.type === 'location')
  if (locs.length) out.push('## Locations (each trigger is a play)', '', table(['card', 'cost', 'triggers', 'PE/trigger', 'copies', 'PE/copy', 'VP PE'],
    locs.map(c => [c.name, `${c.cost}`, `${c.plays}`, f(c.pe.all.m), `${c.copies}`, f(c.pePerCopy, 1), f(c.vpPe, 1)])), '')

  // validation
  out.push('## Checks', '', 'Win share × players by tenth of seats\' PE per own turn (should rise steadily):', '',
    table(['tenth', ...r.deciles.map((_d, i) => `${i + 1}`)], [['PE/turn', ...r.deciles.map(d => f(d.pe, 1))], ['lift', ...r.deciles.map(d => f(d.w))]]), '',
    '## Not priced (counted only)', '', 'These cards do things the ledger can\'t price, so they read low:', '',
    ...Object.entries(UNVALUED).map(([id, why]) => `- ${r.cards.find(c => c.id === id)?.name ?? id}: ${why}`), '')
  return out.join('\n')
}
