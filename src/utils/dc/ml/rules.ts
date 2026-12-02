// War of Light ML bot (docs/ml.md, "Passive blind spots"): plain rules for what the net handles badly. It plays its
// Weaknesses and starters before it ever picks Feed the Beast, throws away cards it could have fed, destroyed or
// discarded, and doesn't spend a possession on a dud. The app's Champion and its hints follow them (HABITS); training
// never does. A rule that applies is the move; anything else is the bot's own choice, from the moves the rules leave it.
// They are War of Light's: in a base-set room the bot plays as it is.
import type { DcAnswer, DcPrompt, DcState } from '../../../types/dc'
import { PUNCH, VULNERABILITY } from '../../../data/dcCards'
import { dcAbilities } from '../../dcLogic'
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
   *  turn, and in hand it can still be fed, destroyed or discarded (under Krona it doesn't move the clock either). The
   *  net is shown the held cards as played (`asPlayed`) and still offered the Anti-Monitor strike they would block:
   *  without both, holding them cost about a fifth of its wins */
  hold?: boolean
}

/** What the app's Champion and its hints follow. */
export const HABITS: PassiveRules = { feed: 'punch', dodge: true, plague: true, hold: true }

/** The habits a room's hints and grades follow: War of Light's; none in a base-set room (its Champion plays the net's
 *  own move). */
export const habitsFor = (st: DcState): PassiveRules => (st.wol ? HABITS : {})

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

/** The room as the net is shown it on `pid`'s turn while junk is held: the held cards as played. It learned with its hand
 *  played out and judges one left over badly. Only for the net to look at: in the real room they stay in hand. */
export function asPlayed(st: DcState, pid: string): DcState {
  const t = st.turn
  const p = st.players[pid]
  if (!st.wol || !t || t.pid !== pid || !p.hand.some(isDud)) return st
  return {
    ...st,
    players: { ...st.players, [pid]: { ...p, hand: p.hand.filter(c => !isDud(c)) } },
    turn: { ...t, played: [...t.played, ...p.hand.filter(isDud)] },
  }
}

/** What the net chooses its turn moves by under these rules (netBot's `see`). */
export const sightFor = (r: PassiveRules | undefined) => (r?.hold ? asPlayed : undefined)

/** The moves the rules leave to the bot's own choice: none when only held cards could be played and the turn can't end
 *  yet (an Attack is still being answered). With nothing but held cards in hand the Anti-Monitor can be struck as with a
 *  played-out hand, which the bots' move list otherwise waits for (bots/moves.ts). */
export function heldBack(st: DcState, pid: string, legal: readonly Move[], r: PassiveRules): readonly Move[] {
  if (!r.hold) return legal
  const kept = legal.filter(m => !(m.kind === 'play' && isDud(m.inst)))
  const hand = st.players[pid].hand
  const listed = kept.some(m => m.kind === 'ability' && m.key === 'pv:strike')
  if (listed || !legal.length || !hand.length || !hand.every(isDud)) return kept
  return dcAbilities(st, pid).some(a => a.key === 'pv:strike' && a.ready) ? [...kept, { kind: 'ability', pid, key: 'pv:strike' }] : kept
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
      if (!st.wol) return bot.plan?.(st, pid, legal, rng) ?? null
      const rule = passiveMove(st, pid, legal, r)
      if (rule) return rule
      const kept = heldBack(st, pid, legal, r)
      if (kept.length || !legal.length) return bot.plan?.(st, pid, kept, rng) ?? null
      return 'wait'
    },
    answerAt: (st, pid, pr, rng) => (st.wol ? passiveAnswer(st, pid, pr, r) : null) ?? bot.answerAt?.(st, pid, pr, rng),
  }
}
