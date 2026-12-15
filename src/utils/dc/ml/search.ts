// War of Light ML bot (docs/ml.md, "Thinking about play order"): the net, thinking about the order it plays its own turn
// in. Every decision is still the net's, but before a move that isn't forced it tries the likely first moves (the net's
// own, its next best plays and its likeliest buy) in a number of guessed worlds, lets the net finish the turn in each,
// and takes another move only when that is clearly better. A guess starts from the room with everything the seat can't
// know in a fixed order (moment.ts, redactFor: its deck under any top it saw go there, the main deck, which hidden
// Super-Villains are in the game, each foe's hand and deck together) and shuffles that, with its own dice: the search
// knows what is left in its deck, and nothing it works out can depend on the real order.
import { canAct, defaultAnswer, promptOf, settleDc, waitingOn } from '../../dcLogic'
import type { DcState } from '../../../types/dc'
import { knownTopOf } from '../core'
import { applyMove, legalMoves } from '../bots/moves'
import { mix, mulberry32, type Rng } from '../bots/rng'
import type { Bot, Move } from '../bots/types'
import { decision } from './encode'
import { redactFor } from './moment'
import type { Net } from './net'
import { moveItems, netBot, publicOf, seatView, type Sight } from './netBot'
import { sightFor, withPassiveRules, type PassiveRules } from './rules'

export interface SearchOptions {
  name?: string
  /** rules followed by the bot and in the turns it tries out (the app); none by default */
  rules?: PassiveRules
  /** guessed worlds a choice is tried in */
  worlds?: number
  /** the net's next best plays tried beside its own move */
  top?: number
  /** another move is taken only when it is better by this much (of a game's share) on average, and by `z` errors */
  margin?: number
  z?: number
  /** stop guessing once this long has passed and `minWorlds` are in (the app, so a slow phone doesn't stall) */
  budgetMs?: number
  minWorlds?: number
  /** every time it moves otherwise than the net would */
  onSwitch?: (from: Move, to: Move, gain: number) => void
  /** every time a choice was tried in guessed worlds (not when it only took the net's move) */
  onSearched?: () => void
}

/** A world `pid` could be in: every card it can't know dealt again. */
export function guessWorld(st: DcState, pid: string, d: number): DcState {
  const rng = mulberry32(mix(st.logCount, st.seatOrder.indexOf(pid) + 1, 40009 + d))
  const shuffle = <T,>(xs: T[]) => { for (let i = xs.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [xs[i], xs[j]] = [xs[j], xs[i]] } return xs }
  const blank = redactFor(st, pid, mix(st.logCount, 52363, d))
  const players = { ...blank.players }
  for (const id of st.seatOrder) {
    const p = players[id]
    if (id === pid) {
      const k = knownTopOf(st, pid).length
      players[id] = { ...p, deck: [...p.deck.slice(0, k), ...shuffle(p.deck.slice(k))] }
    } else {
      const pool = shuffle([...p.hand, ...p.deck])
      players[id] = { ...p, hand: pool.slice(0, p.hand.length), deck: pool.slice(p.hand.length) }
    }
  }
  // the Super-Villains under the face-up one (all of them while the top is face down)
  const from = st.svFaceUp ? 1 : 0
  const superVillains = [...blank.superVillains.slice(0, from), ...shuffle(blank.superVillains.slice(from))]
  return { ...blank, seed: mix(st.logCount, 52361, d), mainDeck: shuffle([...blank.mainDeck]), superVillains, players }
}

/** The net's guess at `pid`'s share of the game from here. */
function valueAt(net: Net, st: DcState, pid: string, see?: Sight): number {
  const shown = see ? see(st, pid) : st
  const v = seatView(shown, pid)
  const pub = publicOf(shown, pid)
  const d = decision(v, pub, { kind: 'move' }, moveItems(shown, pid, legalMoves(shown, pid), v, pub).map(x => x.opt))
  return net.value(net.context(d), st.seatOrder.length)[0]
}

/** What a finished turn is worth: the real share if the game is over (or ends with the turn), else the net's guess. */
export function worthAt(net: Net, st: DcState, pid: string, see?: Sight): number {
  const share = (s: DcState) => ((s.winners ?? []).includes(pid) ? 1 / s.winners!.length : 0)
  if (st.phase !== 'playing') return share(st)
  if (st.turn?.pid === pid && canAct(st, pid)) {
    const ended = applyMove(st, { kind: 'end', pid })
    if (ended && ended.phase === 'ended') return share(ended)
  }
  return valueAt(net, st, pid, see)
}

/** `bot` finishes `pid`'s turn from `st` (the foes' answers too), stopping where it would end it. */
export function playOut(bot: Bot, st: DcState, pid: string, rng: Rng): DcState {
  for (let i = 0; i < 250; i++) {
    if (st.phase !== 'playing' || st.turn?.pid !== pid) break
    const waiting = waitingOn(st)
    if (!waiting.length) { const s = settleDc(st); if (s) { st = s; continue } }
    const legal = canAct(st, pid) ? legalMoves(st, pid) : []
    const planned = legal.length ? bot.plan!(st, pid, legal, rng) : null
    if (waiting.length && (!legal.length || planned === 'wait')) {
      const w = waiting[0]
      const found = promptOf(st, w)
      if (!found) break
      const answer = bot.answerAt!(st, w, found.prompt, rng) ?? bot.answer(seatView(st, w), found.prompt, rng)
      const next = applyMove(st, { kind: 'answer', pid: w, answer }) ?? applyMove(st, { kind: 'answer', pid: w, answer: defaultAnswer(found.prompt) })
      if (!next) break
      st = next
      continue
    }
    if (!planned || planned === 'wait' || planned.kind === 'end') break
    const next = applyMove(st, planned)
    if (!next) break
    st = next
  }
  return st
}

const finishTurn = (net: Net, bot: Bot, st: DcState, pid: string, rng: Rng, see?: Sight): number => worthAt(net, playOut(bot, st, pid, rng), pid, see)

/** The Power `pid` has made this turn in `st` (spent and still to spend), or null when it isn't their turn. */
export const powerMade = (st: DcState, pid: string): number | null => (st.turn?.pid === pid ? (st.turn.spent ?? 0) + st.turn.power : null)

/** For each move: the Power `pid` is expected to have made by the end of this turn if they play it first and the net plays
 *  on (the net's own plays and buys, the foes' answers too), averaged over guessed worlds. `st` is the seat's redacted
 *  room. A slow phone stops guessing after `minWorlds` once `budgetMs` has passed. A move that can't be played gives null. */
export function powerOutlook(net: Net, st: DcState, pid: string, moves: readonly Move[], o: OutlookOptions = {}): (number | null)[] {
  return turnOutlook(net, st, pid, moves, o).map(x => x?.power ?? null)
}

export interface OutlookOptions { rules?: PassiveRules; worlds?: number; minWorlds?: number; budgetMs?: number }

/** powerOutlook, and with each move's Power `pid`'s share of the game where the net would end the turn (worthAt: the real
 *  share if the game ends by then), averaged over the same guessed worlds: the hints' win change (decision 657). */
export function turnOutlook(net: Net, st: DcState, pid: string, moves: readonly Move[], o: OutlookOptions = {}): ({ power: number; win: number } | null)[] {
  const see = sightFor(o.rules)
  const plain = netBot(net, { name: 'power', see })
  const bot = o.rules ? withPassiveRules(plain, o.rules) : plain
  const sums = moves.map(() => ({ n: 0, sum: 0, win: 0 }))
  const worlds = o.worlds ?? 8
  const minWorlds = o.minWorlds ?? 4
  const started = Date.now()
  for (let d = 0; d < worlds; d++) {
    if (o.budgetMs !== undefined && d >= minWorlds && Date.now() - started >= o.budgetMs) break
    const g = guessWorld(st, pid, d)
    moves.forEach((m, i) => {
      const next = applyMove(g, m)
      const end = next ? playOut(bot, next, pid, mulberry32(mix(d, st.logCount, 5))) : null
      const made = end ? powerMade(end, pid) : null
      if (end && made !== null) { sums[i].n++; sums[i].sum += made; sums[i].win += worthAt(net, end, pid, see) }
    })
  }
  return sums.map(x => (x.n ? { power: x.sum / x.n, win: x.win / x.n } : null))
}

/** A move that is part of playing the hand (calling a commander isn't). */
const isPlay = (m: Move) => m.kind === 'play' || m.kind === 'cycle' || (m.kind === 'ability' && !m.key.startsWith('call:'))

export function thinkingBot(net: Net, o: SearchOptions = {}): Bot {
  const see = sightFor(o.rules)
  const plain = netBot(net, { name: o.name ?? 'thinking', see })
  const base = o.rules ? withPassiveRules(plain, o.rules) : plain
  const worlds = o.worlds ?? 12
  const top = o.top ?? 4
  const margin = o.margin ?? 0.004
  const z = o.z ?? 1.5
  const minWorlds = o.minWorlds ?? 6
  const thinker: Bot = {
    ...base,
    plan(st, pid, legal, rng) {
      const own = base.plan!(st, pid, legal, rng)
      if (!own || own === 'wait' || legal.length < 2 || waitingOn(st).length) return own
      const shown = see ? see(st, pid) : st
      const v = seatView(shown, pid)
      const pub = publicOf(shown, pid)
      const items = moveItems(shown, pid, legal, v, pub)
      if (items.length < 2) return own
      const logits = net.logits(decision(v, pub, { kind: 'move' }, items.map(x => x.opt)))
      const ranked = items.map((x, i) => ({ m: x.it, l: logits[i] })).sort((a, b) => b.l - a.l).map(x => x.m)
      const first = ranked[0]
      const tried: Move[] = [first, ...ranked.slice(1).filter(isPlay).slice(0, top)]
      // buying before the next draw (shuffle timing): the net's likeliest buy, when it was about to play
      if (isPlay(first)) { const buy = ranked.find(m => m.kind === 'buy'); if (buy) tried.push(buy) }
      // nothing to order: it is down to buying
      if (tried.length < 2 || !tried.some(isPlay)) return first
      const score = tried.map(() => [] as number[])
      const started = Date.now()
      for (let d = 0; d < worlds; d++) {
        if (o.budgetMs !== undefined && d >= minWorlds && Date.now() - started >= o.budgetMs) break
        const g = guessWorld(st, pid, d)
        tried.forEach((m, i) => {
          const next = applyMove(g, m)
          score[i].push(next ? finishTurn(net, base, next, pid, mulberry32(mix(d, st.logCount, 5)), see) : -1e6)
        })
      }
      o.onSearched?.()
      let best = 0
      let bestGain = 0
      for (let i = 1; i < tried.length; i++) {
        const diff = score[i].map((x, d) => x - score[0][d])
        const mean = diff.reduce((a, b) => a + b, 0) / diff.length
        const error = Math.sqrt(diff.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, diff.length - 1) / diff.length)
        if (mean > margin && mean > z * error && mean > bestGain) { best = i; bestGain = mean }
      }
      if (best) o.onSwitch?.(first, tried[best], bestGain)
      return tried[best]
    },
  }
  // the rules go outside too: they come before any thinking
  return o.rules ? withPassiveRules(thinker, o.rules) : thinker
}
