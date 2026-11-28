// War of Light ML bot (docs/ml.md, "Passive blind spots"): plain rules for the Super-Villain passives the net handles
// badly. The net plays its Weaknesses and starters before it ever picks Feed the Beast or Blood Plague, and doesn't
// spend a possession on a dud. A rule that applies is the move; anything else is the bot's own choice.
import type { DcAnswer, DcPrompt, DcState } from '../../../types/dc'
import { PUNCH, VULNERABILITY } from '../../../data/dcCards'
import { baseId, cardOf } from '../core'
import type { Bot, Move } from '../bots/types'

export interface PassiveRules {
  /** Atrocitus: pass every Weakness left */
  plague?: boolean
  /** The Butcher: feed him a Weakness or a Vulnerability; 'punch' a Punch too, with neither in hand */
  feed?: boolean | 'punch'
  /** Parallax: possessed, lead with a card that makes no Power, so the possession is spent on nothing */
  dodge?: boolean
}

const isWeakness = (c: string) => cardOf(c).type === 'weakness'
const isDud = (c: string) => isWeakness(c) || baseId(c) === VULNERABILITY.id
/** The card of `hand` to feed the Butcher, the most wanted gone first. */
const food = (hand: readonly string[], feed: PassiveRules['feed']) =>
  hand.find(isWeakness) ?? hand.find(c => baseId(c) === VULNERABILITY.id) ?? (feed === 'punch' ? hand.find(c => baseId(c) === PUNCH.id) : undefined)

/** The move a rule makes now, out of `legal`; null when none applies. */
export function passiveMove(st: DcState, pid: string, legal: readonly Move[], r: PassiveRules): Move | null {
  const ability = (key: string) => legal.find(m => m.kind === 'ability' && m.key === key)
  // only the turn's first card can spend the possession
  if (r.dodge && st.turn?.wlRedirect && !st.turn.playedIds?.length) {
    const dud = legal.find(m => m.kind === 'play' && isDud(m.inst))
    if (dud) return dud
  }
  if (r.plague) { const m = ability('pv:plague'); if (m) return m }
  if (r.feed && food(st.players[pid].hand, r.feed)) { const m = ability('pv:feed'); if (m) return m }
  return null
}

/** The answer a rule gives to `pid`'s question (which card to feed the Butcher); null when none applies. */
export function passiveAnswer(st: DcState, pid: string, pr: DcPrompt, r: PassiveRules): DcAnswer | null {
  if (!r.feed || st.pending?.cont.step !== 'pv:feed' || st.pending.cont.by !== pid) return null
  const c = food(pr.cards, r.feed)
  return c ? { cards: [c] } : null
}

/** `bot`, following the rules first. */
export function withPassiveRules(bot: Bot, r: PassiveRules): Bot {
  return {
    ...bot,
    plan: (st, pid, legal, rng) => passiveMove(st, pid, legal, r) ?? bot.plan?.(st, pid, legal, rng) ?? null,
    answerAt: (st, pid, pr, rng) => passiveAnswer(st, pid, pr, r) ?? bot.answerAt?.(st, pid, pr, rng),
  }
}
