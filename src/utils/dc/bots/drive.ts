// A bot's seat in a live room (the user, 2026-11-13: play against bots, or add them to fill the numbers). Pure: the state
// in, the state after ONE move or ONE answer out, so the host's phone can take it a step at a time at a pace people can
// watch, and a reload carries on from wherever the room is. Nothing here keeps its own state: the dice come from the
// room's seed and log count, so two phones that think they are running the bots write the same thing.
import type { DcState } from '../../../types/dc'
import { canAct, defaultAnswer, promptOf, settleDc, waitingOn } from '../../dcLogic'
import { GREEDY } from './greedy'
import { applyMove, describeMove, legalMoves } from './moves'
import { PLANNER, plannerFor } from './planner'
import { mix, mulberry32 } from './rng'
import { expertModel, masterModel, tunedWeights } from './tuned'
import { expertFor } from './expert'
import type { Bot, BotSet, Move } from './types'
import { viewOf } from './view'
import type { BotLevel } from './levels'
import { agesBotSalvage } from '../wolAges'
import { srBotKey } from '../saltroad'
import { forgeBotKey } from '../forge'
import { priceOf } from '../core'
import { wlbOn } from '../wolPatch'
export { BOT_LEVELS, type BotLevel } from './levels'


/** The sim's name for the set a room plays. */
export function botSetOf(st: DcState): BotSet {
  if (st.wol && st.wlPool === 'saltroad') return 'saltroad'
  if (st.wol) return 'wol'
  if (st.set === 'jld') return 'jld'
  return st.bn ? 'bn' : 'base'
}

/** The self-play nets, once their weights are in (ml/champion.ts): War of Light's and, since 2026-12-03, the base set's. */
const champions: Partial<Record<BotSet, Bot>> = {}
export const setChampion = (bot: Bot, set: BotSet = 'wol') => { champions[set] = bot }
/** Emerald Dawn's (War of Light Balanced) net, run ppo7b (decision 655): its rooms are the 'wol' set, so it has a slot of its own. */
let wolbChampion: Bot | null = null
export const setWolbChampion = (bot: Bot) => { wolbChampion = bot }

/** The bot an Emerald Dawn seat plays: Easy, its Champion net (Medium until the weights are in), and Medium for any other
 *  level, since the search bots were tuned on War of Light's cards. */
function wolbBot(level: BotLevel): Bot {
  if (level === 'easy') return botFor('easy', 'wol')
  return level === 'champion' && wolbChampion ? wolbChampion : PLANNER
}

/** easy: greedy buys with sensible answers; medium: the planner; hard: the planner with the tuned weights for the set;
 *  expert: the turn search and the learned buy values (War of Light and the base set; Hard's play on the other sets); master:
 *  the same search with the simulator's best values and answers (War of Light and the base set; the Expert elsewhere);
 *  champion: the set's self-play net (War of Light and the base set; Master until its weights have loaded). */
export function botFor(level: BotLevel, set: BotSet): Bot {
  if (level === 'champion') return champions[set] ?? botFor('master', set)
  if (level === 'easy') return { name: 'easy', move: GREEDY.move, answer: PLANNER.answer }
  if (level === 'hard') return plannerFor('hard', undefined, tunedWeights(set))
  if (level === 'expert') return expertFor('expert', set, expertModel(set), tunedWeights(set))
  if (level === 'master') return expertFor('master', set, masterModel(set) ?? expertModel(set), tunedWeights(set))
  return PLANNER
}

/** Lantern Ages: before a bot buys or ends its turn, it may Salvage a card from the structure first (wolAges.ts).
 *  Saltroad: it may Hitch, Reserve or Inscribe first (saltroad.ts srBotKey). */
export function agesBotMove(st: DcState, pid: string, move: Move): Move {
  if (st.wlPool === 'saltroad') {
    const sr = srBotKey(st, pid, move.kind === 'play' ? { kind: 'play', inst: move.inst } : { kind: move.kind })
    return sr ? { kind: 'ability', pid, key: sr } : move
  }
  // Lantern Forge (forge.ts): it charges the hand card whose Battery line is worth more than playing it
  if (st.wlPool === 'forge') {
    const fg = forgeBotKey(st, pid)
    return fg ? { kind: 'ability', pid, key: fg } : move
  }
  if (!st.wlAges || (move.kind !== 'buy' && move.kind !== 'end')) return move
  const key = agesBotSalvage(st, pid, priceOf(st, { from: 'superVillain' }))
  return key ? { kind: 'ability', pid, key } : move
}

/** What a bot did, for the log's note when it had to fall back. */
export interface BotStep { next: DcState; what: string; fallback?: boolean; /** nothing to write: it waits for the others' answers */ wait?: true }

/** The seats that are bots, in seat order. */
export const botSeats = (st: DcState) => st.seatOrder.filter(id => st.players[id]?.bot)

/** The bot (if any) the room is waiting on: one asked a question, else the one whose turn it is. */
export function botToAct(st: DcState): { pid: string; kind: 'answer' | 'turn' } | null {
  if (st.phase !== 'playing') return null
  const asked = waitingOn(st).find(id => st.players[id]?.bot)
  if (asked) return { pid: asked, kind: 'answer' }
  const t = st.turn?.pid
  if (t && st.players[t]?.bot && canAct(st, t)) return { pid: t, kind: 'turn' }
  return null
}

/** One step for `pid`: answer the question put to them, or make one move of their turn. null when there is nothing to do. */
export function botStep(st: DcState, pid: string, tick = 0): BotStep | null {
  const level = st.players[pid]?.bot
  if (!level) return null
  const set = botSetOf(st)
  // Lantern Ages: the Champion net was trained on the five-card Line-Up; a Champion seat plays as Master
  // Lantern Ages and Lantern Forge: the net doesn't know the structure or the Battery, so a Champion seat plays as Master
  // War of Light Balanced: the stronger bots were trained on the original set, so a Balanced room offers Easy, Medium and its
  // own Champion, and any other level plays as Medium (a room switched to Balanced with a stronger seat)
  const bot = wlbOn(st) ? wolbBot(level) : botFor(level === 'champion' && (st.wlAges || st.wlPool === 'forge') ? 'master' : level, set)
  const rng = mulberry32(mix(st.seed, st.logCount, tick, 91))
  const found = promptOf(st, pid)
  if (found && waitingOn(st).includes(pid)) {
    // a bot that throws on a prompt it doesn't know answers plainly instead of stopping the room
    let answer = defaultAnswer(found.prompt)
    let threw = false
    try { answer = bot.answerAt?.(st, pid, found.prompt, rng) ?? bot.answer(viewOf(st, pid, set), found.prompt, rng) } catch { threw = true }
    const move: Move = { kind: 'answer', pid, answer }
    const next = applyMove(st, move)
    if (next) return threw ? { next, what: 'answered plainly (the bot threw)', fallback: true } : { next, what: 'answered' }
    // the engine refused the answer: the plainest one that is allowed
    const plain = applyMove(st, { kind: 'answer', pid, answer: defaultAnswer(found.prompt) })
    return plain ? { next: plain, what: 'answered plainly', fallback: true } : null
  }
  // The attack track of a bot's own turn, every answer in (a human answered last): only the turn's phone carries it on
  // (trackSettler), a bot has no phone, and a turn can't end while the track is open, so the table stood still. The host does it.
  if (st.turn?.pid === pid && st.bg?.pending && !st.pending && !st.queue.length) {
    const settled = settleDc(st)
    if (settled) return { next: settled, what: 'settled the attack' }
  }
  if (!canAct(st, pid)) {
    // every answer is in and nothing has carried on: settle it
    const settled = waitingOn(st).length ? null : settleDc(st)
    return settled ? { next: settled, what: 'settled' } : null
  }
  const legal = legalMoves(st, pid)
  if (!legal.length) return null
  const planned = bot.plan?.(st, pid, legal, rng) ?? null
  // it wants nothing more but can't end yet (its Attack is still being answered): stand still, the room moves on an answer
  if (planned === 'wait' && waitingOn(st).some(id => id !== pid)) return { next: st, what: 'waiting', wait: true }
  let chosen: Move
  let threw = false
  try { chosen = planned && planned !== 'wait' ? planned : bot.move(viewOf(st, pid, set), legal, rng) } catch { threw = true; chosen = GREEDY.move(viewOf(st, pid, set), legal, rng) }
  const move = agesBotMove(st, pid, chosen)
  const next = applyMove(st, move)
  if (next) return threw ? { next, what: `${describeMove(move)} (the bot threw, played greedy)`, fallback: true } : { next, what: describeMove(move) }
  // a legal move refused: end the turn rather than stand still
  const end = applyMove(st, { kind: 'end', pid })
  return end ? { next: end, what: `${describeMove(move)} refused, ended the turn`, fallback: true } : null
}
