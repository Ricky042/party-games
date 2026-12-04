// Every move a player could make now, and making one (#113). The list is what the screens offer, plus the engine's
// own entry points the screens don't show yet; each is
// one call into src/utils/dcLogic.ts, so the engine stays the judge of what's allowed.
import type { DcState } from '../../../types/dc'
import {
  activateDcAbility, answerDc, buyCard, canAct, dcAbilities, endTurn, playCard, priceOf, riddlerGain, risesFree,
  settleDc, wolCanCycle, wolCycle,
} from '../../dcLogic'
import type { DcBuy } from '../../dcLogic'
import { baseId, cardOf, rulesOf } from '../core'
import type { Move } from './types'

/** The moves `pid` can make on their turn now (none when it isn't their turn or something is waiting on an answer).
 *  Answers to prompts are not listed: a prompt's answers are the answer policy's to build. */
export function legalMoves(st: DcState, pid: string): Move[] {
  if (!canAct(st, pid)) return []
  const p = st.players[pid]
  const t = st.turn!
  const out: Move[] = []
  const can = rulesOf(st).canPlay
  for (const inst of new Set(p.hand)) if (!can || can(st, pid, inst)) out.push({ kind: 'play', pid, inst })

  const buys: DcBuy[] = [{ from: 'superVillain' }, { from: 'kick' }, ...st.lineUp.filter(Boolean).map(inst => ({ from: 'lineUp' as const, inst }))]
  // Nekron's Open Graves: a card out of a Crypt, one of each kind in each (your own first), the dearer ones only (a starter is not worth a turn's Power)
  if (st.wol) {
    for (const owner of [pid, ...st.seatOrder.filter(id => id !== pid)]) {
      const seen = new Set<string>()
      for (const inst of st.players[owner]?.crypt ?? []) {
        if (seen.has(baseId(inst)) || cardOf(inst).cost < 1) continue
        seen.add(baseId(inst))
        buys.push({ from: 'crypt', owner, inst })
      }
    }
  }
  // Saltroad: the cards in your own Reserve
  for (const inst of p.srReserve ?? []) buys.push({ from: 'reserve', inst })
  for (const buy of buys) { const c = priceOf(st, buy); if (c !== null && c <= t.power) out.push({ kind: 'buy', pid, buy }) }

  for (const a of dcAbilities(st, pid)) {
    if (!a.ready) continue
    // a Super-Villain's passive ability (decision 470): offered only when it is worth using, so every bot, even a random one, plays them sensibly
    if (a.key.startsWith('pv:') && !passiveWorth(st, pid, a.key)) continue
    // Lantern Ages' Salvage: the drivers ask agesBotSalvage before a buy or the end (drive.ts agesBotMove), not the bots
    if (a.key.startsWith('salvage:')) continue
    // Saltroad's Hitch, Reserve and Inscribe: likewise asked of srBotKey by the drivers
    if (a.key.startsWith('sr:')) continue
    out.push({ kind: 'ability', pid, key: a.key })
    // Rise's pay step (the screen's 'rise:<inst>|<pay>'): the card paid with named at once, so no question is asked
    if ((st.bn || st.wol) && a.key.startsWith('rise:') && !risesFree(a.source, st)) {
      for (const pay of new Set(p.hand)) out.push({ kind: 'ability', pid, key: `${a.key}|${pay}` })
    }
  }
  if (t.riddler && t.power >= 3 && st.mainDeck.length) out.push({ kind: 'riddler', pid })
  if (st.wol && wolCanCycle(st, pid)) out.push({ kind: 'cycle', pid })
  // End turn waits for an attack still being answered
  if (!st.bg) out.push({ kind: 'end', pid })
  return out
}

/** Whether a passive ability is worth making: the Butcher takes a Weakness or a starter, and the Anti-Monitor is struck
 *  only with a played-out hand whose Power buys nothing in the Line-Up or the Victory Points (the answer is "all"). */
function passiveWorth(st: DcState, pid: string, key: string): boolean {
  const hand = st.players[pid].hand
  if (key === 'pv:feed') return hand.some(c => { const t = cardOf(c).type; return t === 'weakness' || t === 'starter' })
  // (a played-out hand with Power left: the Expert strikes with what it would not spend; greedy never does)
  if (key === 'pv:strike') return !hand.length
  return true
}

/** Make the move: the new state, or null when the engine refuses it. An answer carries on as the phones would
 *  (answerNext's way): the last answer settles the prompt. */
export function applyMove(st: DcState, m: Move): DcState | null {
  switch (m.kind) {
    case 'play': return playCard(st, m.pid, m.inst)
    case 'buy': return buyCard(st, m.pid, m.buy)
    case 'ability': return activateDcAbility(st, m.pid, m.key)
    case 'riddler': return riddlerGain(st, m.pid)
    case 'cycle': return wolCycle(st, m.pid)
    case 'end': return endTurn(st, m.pid)
    case 'answer': { const next = answerDc(st, m.pid, m.answer); return next && (settleDc(next) ?? next) }
  }
}

/** A move in a few words, for repros and the log of a stall. */
export function describeMove(m: Move): string {
  switch (m.kind) {
    case 'play': return `${m.pid} play ${m.inst}`
    case 'buy': return `${m.pid} buy ${m.buy.from === 'lineUp' || m.buy.from === 'crypt' ? m.buy.inst : m.buy.from}`
    case 'ability': return `${m.pid} ability ${m.key}`
    case 'answer': return `${m.pid} answer ${JSON.stringify(m.answer)}`
    default: return `${m.pid} ${m.kind}`
  }
}
