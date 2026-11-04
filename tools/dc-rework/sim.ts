// Greedy simulated Rework games, 30 at each player count, for balance (npx tsx tools/dc-rework/sim.ts): every player plays their whole hand, transforms what they can afford after buying
// the dearest thing they can (a Super-Villain first), answers prompts with the first option / first cards.
import type { DcState } from '../../src/types/dc'
import {
  activateDcAbility, answerNext, buildDcPlayer, buildInitialReworkState, buyCard, canAct, dcAbilities, endTurn, playCard, priceOf,
  scoresOf, startDc, waitingOn,
} from '../../src/utils/dcLogic'

function lobby(n: number): DcState {
  const st = buildInitialReworkState('SIM', 'p0', 'P0')
  for (let i = 1; i < n; i++) { st.players[`p${i}`] = buildDcPlayer(`p${i}`, `P${i}`, false, i); st.seatOrder.push(`p${i}`) }
  return st
}
const answer = (st: DcState) => answerNext(st, pr => (pr.kind === 'option' ? { cards: [], option: pr.options![0].id }
  : pr.kind === 'defend' ? { cards: pr.cards.slice(0, 1) } : { cards: pr.cards.slice(0, pr.min) }))

for (const n of [2, 3, 4, 5, 6]) {
  const turns: number[] = [], svs: number[] = [], ends: Record<string, number> = {}, tfs: number[] = [], vps: number[] = [], spread: number[] = []
  for (let g = 0; g < 30; g++) {
    let st = startDc(lobby(n), g * 7919 + n) as DcState
    let guard = 0, nTurns = 0, transforms = 0
    while (st.phase === 'playing' && guard++ < 20000) {
      if (waitingOn(st).length) { st = answer(st) ?? st; continue }
      const pid = st.turn!.pid
      if (!canAct(st, pid)) { st = answer(st) ?? endTurn(st, pid) ?? st; continue }
      const p = st.players[pid]
      if (p.hand.length) { st = playCard(st, pid, p.hand[0]) ?? endTurn(st, pid)!; continue }
      const opts = [{ from: 'superVillain' as const }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst })), { from: 'kick' as const }]
      const ok = opts.map(b => ({ b, c: priceOf(st, b) })).filter(x => x.c !== null && x.c <= st.turn!.power)
      if (ok.length) {
        const best = ok.find(x => x.b.from === 'superVillain') ?? ok.sort((a, b) => b.c! - a.c!)[0]
        if (best.b.from !== 'kick' || st.turn!.power >= 3) { const nx = buyCard(st, pid, best.b); if (nx) { st = nx; continue } }
      }
      const tf = dcAbilities(st, pid).find(a => a.ready && a.key.startsWith('tf:'))
      if (tf) { const nx = activateDcAbility(st, pid, tf.key); if (nx) { st = nx; transforms++; continue } }
      nTurns++
      st = endTurn(st, pid) ?? st
    }
    turns.push(nTurns / n)
    const sc = scoresOf(st)
    svs.push(sc.reduce((a, s) => a + s.superVillains, 0))
    ends[st.superVillains.length ? 'pack ran out' : 'last villain'] = (ends[st.superVillains.length ? 'pack ran out' : 'last villain'] ?? 0) + 1
    tfs.push(transforms / n)
    const vp = sc.map(s => s.vp).sort((a, b) => b - a)
    vps.push(vp[0]); spread.push(vp[0] - vp[vp.length - 1])
  }
  const avg = (xs: number[]) => (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1)
  console.log(`${n}p: ${avg(turns)} turns each · ${avg(svs)} villains defeated · ends ${JSON.stringify(ends)} · ${avg(tfs)} transforms each · winner ${avg(vps)} VP · spread ${avg(spread)}`)
}
