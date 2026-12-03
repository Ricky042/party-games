// Skull's tutorial (/#/tutorials/skull): one round against Priya, Dela and Marcus (a table of four, you host). You and
// Marcus place a coaster or two (Marcus's first is a skull), you open the bidding, Priya raises, you outbid her, flip your
// own stack and one of Priya's roses, and win the round. Every move goes through skullLogic's pure moves; registry.test.ts
// and skull.test.ts play the whole script.
import type { CoasterType, SkullGameState } from '../types/skull'
import { normalizeSkullGame } from '../hooks/normalize'
import { flattenForFirebase } from '../utils/firebasePaths'
import { applyPaths } from '../screens/labPaths'
import { getStoredName } from '../utils/roomCode'
import {
  activePlayers, buildInitialSkullState, buildSkullPlayer, flipCoasterUpdate, nextRoundUpdate, ownSkullPenaltyUpdate,
  passBidUpdate, placeCoasterUpdate, raiseBidUpdate, startBidUpdate, startRound,
} from '../utils/skullLogic'
import type { SkullUpdate } from '../utils/skullLogic'
import type { TutorialDef, TutorialRules, TutorialStep } from './types'

export const SK_ME = 'sam'
const PRIYA = 'priya'
const DELA = 'dela'
const MARCUS = 'marcus'
const BOTS = [PRIYA, DELA, MARCUS]

const storedName = () => { try { return getStoredName().trim() || 'Sam' } catch { return 'Sam' } }

/** the table as the screen's write would leave it */
const apply = (st: SkullGameState, u: SkullUpdate | null): SkullGameState | null =>
  u ? applyPaths(st, flattenForFirebase(u), normalizeSkullGame) : null

/** Four seats, round one, the placing phase, your turn. */
export function skStart(): SkullGameState {
  let st = buildInitialSkullState('LEARN', SK_ME, storedName())
  st.createdAt = 0
  ;[[PRIYA, 'Priya'], [DELA, 'Dela'], [MARCUS, 'Marcus']].forEach(([id, name], i) => {
    st.players[id] = buildSkullPlayer(id, name, false, i + 1)
    st.seatOrder.push(id)
  })
  st = normalizeSkullGame({ ...st, ...startRound(st, SK_ME) })
  return st
}

const turnOf = (st: SkullGameState) => st.currentTurnId
const isBot = (id: string) => BOTS.includes(id)

/** The scripted table: each places a rose (Marcus a skull first), Priya raises to 2 and passes once outbid, the others
 *  pass. `free` (after the tutorial) plays on with a plain random player instead. */
function skBotMove(st: SkullGameState, free: boolean): SkullGameState | null {
  if (st.winner) return null
  const id = turnOf(st)
  if (st.phase === 'placing' && isBot(id)) {
    const p = st.players[id]
    if (!free) {
      const type: CoasterType = id === MARCUS && p.stack.length === 0 && p.hand.includes('skull') ? 'skull' : 'flower'
      return apply(st, placeCoasterUpdate(st, id, p.hand.includes(type) ? type : p.hand[0]))
    }
    const total = activePlayers(st.seatOrder, st.players).reduce((s, x) => s + st.players[x].stack.length, 0)
    if (p.stack.length > 0 && (p.hand.length === 0 || Math.random() < 0.3)) {
      return apply(st, startBidUpdate(st, id, 1 + Math.floor(Math.random() * Math.min(total, p.stack.length + 1))))
    }
    const type: CoasterType = p.hand.includes('skull') && Math.random() < 0.25 ? 'skull' : (p.hand.includes('flower') ? 'flower' : 'skull')
    return apply(st, placeCoasterUpdate(st, id, type))
  }
  if (st.phase === 'bidding' && isBot(id) && !st.players[id].passed) {
    if (!free) return apply(st, id === PRIYA && st.currentBid < 2 ? raiseBidUpdate(st, id, 2) : passBidUpdate(st, id))
    const total = activePlayers(st.seatOrder, st.players).reduce((s, x) => s + st.players[x].stack.length, 0)
    return apply(st, st.currentBid < total && Math.random() < 0.4 ? raiseBidUpdate(st, id, st.currentBid + 1) : passBidUpdate(st, id))
  }
  if (st.phase === 'flipping' && isBot(id) && st.highBidderId === id) {
    const mine = st.flippedCounts[id] ?? 0
    if (mine < st.players[id].stack.length) return apply(st, flipCoasterUpdate(st, id, id))
    const target = st.seatOrder.find(t => t !== id && (st.flippedCounts[t] ?? 0) < st.players[t].stack.length)
    return target ? apply(st, flipCoasterUpdate(st, id, target)) : null
  }
  if (st.phase === 'roundEnd' && st.ownSkullPenaltyPending && isBot(st.highBidderId)) {
    const p = st.players[st.highBidderId]
    return apply(st, ownSkullPenaltyUpdate(st, st.highBidderId, [...p.hand, ...p.stack].includes('flower') ? 'flower' : 'skull'))
  }
  return null
}

export const skMine = (st: SkullGameState): boolean => {
  if (st.winner) return true
  const id = turnOf(st)
  if (st.phase === 'placing') return id === SK_ME
  if (st.phase === 'bidding') return id === SK_ME && !st.players[SK_ME].passed
  if (st.phase === 'flipping') return st.highBidderId === SK_ME
  if (st.phase === 'roundEnd') return !(st.ownSkullPenaltyPending && isBot(st.highBidderId))
  return false
}

export const SKULL_RULES: TutorialRules<SkullGameState> = {
  bot: st => skBotMove(st, false),
  freeBot: st => skBotMove(st, true),
  myMove: skMine,
  normalize: normalizeSkullGame,
  ended: st => !!st.winner,
  watchHint: 'The others are about to move.',
}

const me = (st: SkullGameState) => st.players[SK_ME]

/** only a coaster of this type placed on your stack */
function place(id: string, type: CoasterType, s: { title: string; text: string }): TutorialStep<SkullGameState> {
  const count = (st: SkullGameState) => me(st).stack.length
  const sel = type === 'flower' ? 'flower' : 'skull'
  return {
    id, ...s, go: 'move', hint: 'Tap Place a coaster, then the rose.',
    // the sheet's rose first (the second tap), the button only until the sheet is up
    aim: () => [{ sel: [`[data-skull="coaster:${sel}"]:not([disabled])`], hint: 'Tap the rose.' }, { sel: ['[data-tut="skull-place"]:not([disabled])'] }],
    accept: (p, n) => count(n) === count(p) + 1 && me(n).stack[count(n) - 1] === type,
    done: st => count(st) > 0 && me(st).stack[count(st) - 1] === type && st.currentTurnId !== SK_ME,
    play: st => apply(st, placeCoasterUpdate(st, SK_ME, type)),
  }
}

export const SKULL_TUTORIAL: TutorialDef<SkullGameState> = {
  game: 'skull',
  title: 'Skull: the basics',
  start: skStart,
  steps: [
    { id: 'goal', go: 'next', title: 'Roses and a skull',
      text: 'Everyone holds three roses and one skull, face down. Win two rounds, by bidding you can flip that many coasters without finding a skull, and you win the game.' },
    { id: 'hand', go: 'next', title: 'Your hand', aim: () => [{ sel: ['[data-skull="hand"]'] }],
      text: 'These are your four coasters. Hold to peek: only you see them. Nobody else’s are ever shown until they’re flipped.' },
    place('place1', 'flower', { title: 'Place a coaster', text: 'In turn, everyone puts one coaster face down on their stack. Start with a rose.' }),
    { id: 'bots1', go: 'watch', title: 'The others place', text: 'Priya, Dela and Marcus each put one down. Is any of them a skull? Nobody can tell.' },
    place('place2', 'flower', { title: 'Add another', text: 'Stacks grow round the table. The coaster you place last sits on top, and is the first to be flipped.' }),
    { id: 'bots2', go: 'watch', title: 'And again', text: 'They each add a second coaster. Eight on the table now.' },
    { id: 'bidIntro', go: 'next', title: 'Or start the bidding', aim: () => [{ sel: ['[data-tut="skull-bid"]'] }],
      text: 'On your turn you may stop placing and bid instead: how many coasters, in total, you will flip without meeting a skull.' },
    {
      id: 'startBid', go: 'move', title: 'Bid 1', hint: 'Tap Start bidding, then Bid 1.',
      text: 'You know your own two are roses. A bid of 1 is the smallest you can make.',
      aim: () => [{ sel: ['[data-tut="skull-bid-go"]:not([disabled])'], hint: 'Tap Bid 1.' }, { sel: ['[data-tut="skull-bid"]:not([disabled])'] }],
      accept: (p, n) => p.phase === 'placing' && n.phase === 'bidding' && n.currentBid === 1 && n.highBidderId === SK_ME,
      done: st => st.phase !== 'placing',
      play: st => apply(st, startBidUpdate(st, SK_ME, 1)),
    },
    { id: 'bids', go: 'watch', title: 'Others bid or pass', text: 'Priya raises to 2. Dela and Marcus pass: once you pass you are out of this round’s bidding.' },
    {
      id: 'raise', go: 'move', title: 'Raise it', hint: 'Tap Raise to 3.',
      text: 'The bid is 2. Raise to 3: your own two roses, and the top coaster of one other stack. You must take the risk to win it.',
      aim: () => [{ sel: ['[data-tut="skull-raise"]:not([disabled])'] }],
      accept: (p, n) => n.currentBid === 3 && n.highBidderId === SK_ME && p.phase === 'bidding',
      done: st => st.currentBid === 3,
      play: st => apply(st, raiseBidUpdate(st, SK_ME, 3)),
    },
    { id: 'priyaPass', go: 'watch', title: 'Priya passes', text: 'When everyone else has passed, the highest bidder has to flip that many coasters. That is you.' },
    {
      id: 'flipOwn', go: 'move', title: 'Flip your own first', hint: 'Tap Flip your top coaster.',
      text: 'The rule: your own stack comes first, top coaster down. Your two are roses, so far so good.',
      aim: () => [{ sel: ['[data-tut="skull-flip-own"]:not([disabled])'] }],
      accept: (p, n) => (n.flippedCounts[SK_ME] ?? 0) === (p.flippedCounts[SK_ME] ?? 0) + 1,
      done: st => (st.flippedCounts[SK_ME] ?? 0) >= me(st).stack.length,
      play: st => apply(st, flipCoasterUpdate(st, SK_ME, SK_ME)),
    },
    {
      id: 'flipPriya', go: 'move', title: 'Now someone else’s', hint: 'Tap Flip on Priya.',
      text: 'One more to reach 3. Pick any other stack: Priya raised, so it is worth a look at hers.',
      aim: () => [{ sel: [`[data-tut="skull-flip:${PRIYA}"]:not([disabled])`] }],
      accept: (p, n) => (n.flippedCounts[PRIYA] ?? 0) === (p.flippedCounts[PRIYA] ?? 0) + 1,
      done: st => st.phase === 'roundEnd',
      play: st => apply(st, flipCoasterUpdate(st, SK_ME, PRIYA)),
    },
    { id: 'won', go: 'next', title: 'A rose: round won', place: 'top',
      text: 'Three roses, no skull: the bid is made and you take a win. Two wins win the game.' },
    {
      id: 'nextRound', go: 'move', title: 'Next round', hint: 'Tap Next round.',
      text: 'Everyone takes their coasters back, and the player who won the bid starts.',
      aim: () => [{ sel: ['[data-tut="skull-next"]:not([disabled])'] }],
      accept: (p, n) => p.phase === 'roundEnd' && n.phase === 'placing',
      done: st => st.phase === 'placing',
      play: st => apply(st, nextRoundUpdate(st)),
    },
    { id: 'skullCost', go: 'next', title: 'When it goes wrong',
      text: 'Flip a skull and the bid fails: you lose a coaster, one of yours picked at random for another player’s skull, or your own choice if you flipped your own. Lose all four and you are out.' },
    { id: 'end', go: 'end', title: 'That’s Skull',
      text: 'Bluff with your skull, read the others, and bid just far enough. Play on, or start again.' },
  ],
}
