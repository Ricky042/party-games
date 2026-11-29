// War of Light ML bot (docs/ml.md, "Passive blind spots"): plain rules for what the net handles badly. It plays its
// Weaknesses and starters before it ever picks Feed the Beast, throws away cards it could have fed, destroyed or
// discarded, and doesn't spend a possession on a dud. The app's Champion and its hints follow them (HABITS); training
// never does. A rule that applies is the move; anything else is the bot's own choice, from the moves the rules leave it.
import type { DcAnswer, DcPrompt, DcState } from '../../../types/dc'
import { PUNCH, VULNERABILITY } from '../../../data/dcCards'
import { baseId, cardOf } from '../core'
import type { Bot, Move } from '../bots/types'
import { wolPassive } from '../wolPassives'

export interface PassiveRules {
  /** The Butcher: feed him a Weakness or a Vulnerability; 'punch' a Punch too, with neither in hand */
  feed?: boolean | 'punch'
  /** Parallax: possessed, lead with a card that makes no Power, so the possession is spent on nothing */
  dodge?: boolean
  /** Atrocitus: a Weakness is played, for its Power and to be rid of it */
  plague?: boolean
  /** otherwise a Weakness or a Vulnerability stays in hand: played or not it goes to the discard pile at the end of the
   *  turn, and in hand it can still be fed, destroyed or discarded (under Krona it doesn't move the clock either) */
  hold?: boolean
}

/** What the app's Champion and its hints follow. */
export const HABITS: PassiveRules = { feed: 'punch', dodge: true, plague: true, hold: true }

const isWeakness = (c: string) => cardOf(c).type === 'weakness'
const isDud = (c: string) => isWeakness(c) || baseId(c) === VULNERABILITY.id
/** The card of `hand` to feed the Butcher, the most wanted gone first. */
const food = (hand: readonly string[], feed: PassiveRules['feed']) =>
  hand.find(isWeakness) ?? hand.find(c => baseId(c) === VULNERABILITY.id) ?? (feed === 'punch' ? hand.find(c => baseId(c) === PUNCH.id) : undefined)

/** The move a rule makes now, out of `legal`; null when none applies. */
export function passiveMove(st: DcState, pid: string, legal: readonly Move[], r: PassiveRules): Move | null {
  const ability = (key: string) => legal.find(m => m.kind === 'ability' && m.key === key)
  const playOf = (which: (c: string) => boolean) => legal.find(m => m.kind === 'play' && which(m.inst))
  // only the turn's first card can spend the possession
  if (r.dodge && st.turn?.wlRedirect && !st.turn.playedIds?.length) {
    const dud = playOf(isDud)
    if (dud) return dud
  }
  if (r.plague && wolPassive(st) === 'atrocitus') {
    const weakness = playOf(isWeakness)
    if (weakness) return weakness
  }
  if (r.feed && food(st.players[pid].hand, r.feed)) { const m = ability('pv:feed'); if (m) return m }
  return null
}

/** The moves the rules leave to the bot's own choice: none when only held cards could be played and the turn can't end
 *  yet (an Attack is still being answered). */
export function heldBack(legal: readonly Move[], r: PassiveRules): readonly Move[] {
  return r.hold ? legal.filter(m => !(m.kind === 'play' && isDud(m.inst))) : legal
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
    // (a bot without `plan` chooses from every move: only the rules' own moves apply to it)
    plan: (st, pid, legal, rng) => {
      const rule = passiveMove(st, pid, legal, r)
      if (rule) return rule
      const kept = heldBack(legal, r)
      if (kept.length || !legal.length) return bot.plan?.(st, pid, kept, rng) ?? null
      return 'wait'
    },
    answerAt: (st, pid, pr, rng) => passiveAnswer(st, pid, pr, r) ?? bot.answerAt?.(st, pid, pr, rng),
  }
}
