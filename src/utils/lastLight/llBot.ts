// A greedy driver for Last Light's tests (and a stand-in seat): it answers what it's asked, plays everything, calls its
// commander, buys the dearest card it can, charges the rest and ends the round. Not a strategy; a way to play a run
// to its end.
import type { LlAsk, LlPlayer, LlState } from '../../types/lastLight'
import { canUndying, cardOf } from './ops'
import { seated, playsLeft } from './bonds'
import {
  callCost, claimed, hasReactChoice, llAnswer, llBuy, llCall, llCharge, llEndRound, llPickReward, llPlay, llReact,
  llRespiteDone, llThin, llUndying, llUse, llWeapon, pickCommander, LL_CHARGE_COST,
} from './llLogic'

const cost = (c: string) => cardOf(c).cost
const junk = (c: string) => { const t = cardOf(c).type; return t === 'weakness' ? 0 : c.startsWith('vulnerability') ? 1 : c.startsWith('punch') ? 2 : 3 }
const byJunk = (a: string, b: string) => junk(a) - junk(b) || cost(a) - cost(b)

/** The bot's picks for a question. */
export function botPicks(p: LlPlayer, a: LlAsk): string[] {
  const cards = [...a.cards]
  const take = (sorted: string[], n: number) => sorted.slice(0, Math.max(a.min, Math.min(a.max, n)))
  switch (a.kind) {
    case 'surveil': return cards.filter(c => junk(c) <= 2 || !!cardOf(c).wl?.madness).slice(0, a.max)
    case 'discard': {
      const mad = cards.filter(c => !!cardOf(c).wl?.madness)
      if (a.min === 0) return mad.slice(0, a.max)
      return take([...mad, ...cards.filter(c => !mad.includes(c)).sort(byJunk)], a.min)
    }
    case 'destroy': return take(cards.filter(c => junk(c) <= 1).sort(byJunk), a.max)
    case 'devour': {
      const meets = cards.filter(c => cost(c) >= (a.need ?? 0)).sort((x, y) => cost(x) - cost(y))
      const pile = meets.filter(c => !p.hand.includes(c))
      if (pile.length) return [pile[0]]
      const weak = cards.filter(c => junk(c) <= 1)
      return weak.length ? [weak[0]] : []
    }
    case 'resurrect': case 'take': case 'play': return take(cards.sort((x, y) => cost(y) - cost(x)), a.max)
    case 'topdeck': return take(cards.sort((x, y) => cost(x) - cost(y)), a.min)
  }
}

/** One move for this seat, or null when it has nothing left to do. */
export function botMove(st: LlState, pid: string): LlState | null {
  const p = st.players[pid]
  if (!p) return null
  switch (st.phase) {
    case 'muster': return p.commander ? null : pickCommander(st, pid, p.offer[0])
    case 'react': {
      if (p.ask) return llAnswer(st, pid, botPicks(p, p.ask))
      if (p.react || !hasReactChoice(st, p)) return null
      const def = p.hand.find(c => !!cardOf(c).defense)
      return llReact(st, pid, def ? `defend:${def}` : st.battery > 3 ? 'shield' : 'take')
    }
    case 'play': {
      if (p.done) return null
      if (p.ask) return llAnswer(st, pid, botPicks(p, p.ask))
      if (playsLeft(st) > 0) {
        for (const c of p.hand) { const n = llPlay(st, pid, c); if (n) return n }
        for (const c of p.discard) if (canUndying(p, { dark: st.dark }, c)) { const n = llUndying(st, pid, c); if (n) return n }
      }
      const used = llUse(st, pid); if (used) return used
      if (!p.cmdCalled && p.power >= callCost(p)) { const n = llCall(st, pid); if (n) return n }
      const taken = claimed(st)
      const buy = st.lineUp.filter(c => !taken.has(c) && cost(c) <= p.power).sort((a, b) => cost(b) - cost(a))[0]
      if (buy) return llBuy(st, pid, buy, Date.now() + p.seatIndex)
      if (p.power >= LL_CHARGE_COST) return llCharge(st, pid)
      return llEndRound(st, pid)
    }
    case 'respite': {
      if (p.respiteDone) return null
      if (st.spoils && !p.weapon && p.seatIndex === 0 && !seated(st).some(q => q.weapon)) return llWeapon(st, pid, true)
      if (!p.picked && p.rewards.length) return llPickReward(st, pid, p.rewards[0])
      if (p.thins < 1) { const t = [...p.deck].sort(byJunk)[0]; if (t && junk(t) <= 2) { const n = llThin(st, pid, t); if (n) return n } }
      return llRespiteDone(st, pid)
    }
    default: return null
  }
}
