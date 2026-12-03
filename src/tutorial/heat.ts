// Heat's tutorial (/#/tutorials/heat), two parts on the USA track against Priya and Moss; both start mid-race on a rigged
// table (positions, hands and decks set), so a corner is a round away. Part one: gear, cards, locking in, the reveal and
// the order of movement, cooling down, a corner paid in Heat, the discard and the draw to seven. Part two: Stress cards,
// adrenaline for the car at the back, a boost's flip, a slipstream, and the spin out (explained). Priya and Moss follow a
// script for the rounds the guide walks through (their plans, reacting with nothing), then play as the app's bots. Every
// move goes through the rules engine; registry.test.ts and heat.test.ts play the whole script.
import type { HeatCard, HeatGear, HeatState } from '../types/heat'
import { applyHeatMove, boost, buildHeatBot, buildInitialHeatState, cooldown, discardAndDraw, endReact, normalizeHeat, racing, slipstream, startRace, submitPlan, takeAdrenaline } from '../utils/heat/heatLogic'
import type { HeatMove } from '../utils/heat/heatLogic'
import { botStep } from '../utils/heat/heatBot'
import { getStoredName } from '../utils/roomCode'
import type { TutorialDef, TutorialRules, TutorialStep } from './types'

export const HEAT_ME = 'p0'
export const HEAT_PRIYA = 'p1'
export const HEAT_MOSS = 'p2'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }
export function heatRng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}

interface Rig { dist: number; lane: 0 | 1; gear: HeatGear; engine: number; hand: HeatCard[]; deck: HeatCard[]; discard: HeatCard[] }

/** The USA track, three cars, the race started and then every car set where the lesson needs it. */
function table(round: number, rigs: Record<string, Rig>): HeatState {
  const lobby = buildInitialHeatState('LEARN', HEAT_ME, storedName())
  lobby.createdAt = 0
  lobby.players[HEAT_PRIYA] = buildHeatBot(HEAT_PRIYA, 'Priya', 'medium', 1)
  lobby.players[HEAT_MOSS] = buildHeatBot(HEAT_MOSS, 'Moss', 'medium', 2)
  lobby.seatOrder.push(HEAT_PRIYA, HEAT_MOSS)
  const st = startRace(lobby, heatRng(11))!
  st.round = round
  for (const [id, r] of Object.entries(rigs)) {
    const p = st.players[id]
    Object.assign(p, { dist: r.dist, lane: r.lane, gear: r.gear, engine: r.engine, hand: [...r.hand], deck: [...r.deck], discard: [...r.discard], played: [] })
    delete p.plan
  }
  st.order = racing(st).sort((a, b) => b.dist - a.dist).map(p => p.id)
  st.adrenaline = st.order.slice(-1)
  st.log = []
  st.fx = []
  return st
}

// ── part one: round 3, Turn One (limit 7, at space 13) just ahead ──────────────────────────────────────────────────
// Priya 11 (gear 2, plays 3 + 2, ends 16), you 10 (gear 2, 4 + 4 = 8, over Turn One by 1), Moss 8 (gear 1, 3, ends 11).
export function heatStart(): HeatState {
  return table(3, {
    [HEAT_ME]: { dist: 10, lane: 0, gear: 1, engine: 5, hand: ['s4', 's4', 's3', 's2', 's1', 's1', 'H'], deck: ['s3', 's2', 's4', 's1', 's2', 's3', 'u5', 'X', 'X', 'X'], discard: ['H', 'u0'] },
    [HEAT_PRIYA]: { dist: 11, lane: 0, gear: 2, engine: 6, hand: ['s3', 's2', 's1', 's1', 's2', 's4', 'u0'], deck: ['s3', 's4', 's1', 's2', 's3', 's4', 's1', 'u5', 'H', 'X', 'X', 'X'], discard: [] },
    [HEAT_MOSS]: { dist: 8, lane: 0, gear: 1, engine: 6, hand: ['s3', 's2', 's1', 's4', 's1', 'u5', 'X'], deck: ['s2', 's3', 's4', 's1', 's2', 's3', 's4', 's1', 'u0', 'H', 'X', 'X'], discard: [] },
  })
}

// ── part two: round 5, the back of the field, corner two (limit 3, space 34) still ahead ──────────────────────────
// Moss 22 (gear 1, 2, ends 24), Priya 20 (gear 2, 2 + 2, ends 24 beside Moss), you 14 (gear 2, 4 + 3 = 7, then adrenaline
// and a boost): last, so adrenaline; the boost flips the 2 on top of your deck; you end beside the two of them and may draft.
export function heatStart2(): HeatState {
  return table(5, {
    [HEAT_ME]: { dist: 14, lane: 0, gear: 2, engine: 4, hand: ['s4', 's3', 's2', 's1', 'X', 'X', 'H'], deck: ['s2', 's3', 's1', 's4', 's1', 's2', 's3', 's4', 'u5', 'X'], discard: ['H', 'H', 'u0'] },
    [HEAT_PRIYA]: { dist: 20, lane: 0, gear: 2, engine: 6, hand: ['s2', 's2', 's1', 's3', 's1', 's4', 'u0'], deck: ['s3', 's4', 's1', 's2', 's3', 's4', 's1', 'u5', 'H', 'X', 'X', 'X'], discard: [] },
    [HEAT_MOSS]: { dist: 22, lane: 0, gear: 1, engine: 6, hand: ['s2', 's3', 's1', 's1', 's4', 's3', 'u0'], deck: ['s2', 's3', 's4', 's1', 's2', 's3', 's4', 's1', 'u5', 'H', 'X', 'X'], discard: [] },
  })
}

// ── the other two ──────────────────────────────────────────────────────────────────────────────────────────────────
/** their plans in the rounds the guide walks through */
const PLANS: Record<string, { gear: HeatGear; cards: HeatCard[] }> = {
  [`3:${HEAT_PRIYA}`]: { gear: 2, cards: ['s3', 's2'] },
  [`3:${HEAT_MOSS}`]: { gear: 1, cards: ['s3'] },
  [`5:${HEAT_PRIYA}`]: { gear: 2, cards: ['s2', 's2'] },
  [`5:${HEAT_MOSS}`]: { gear: 1, cards: ['s2'] },
}
const SCRIPTED_ROUNDS = new Set([3, 5])

/** The next move of whichever of Priya and Moss is due, null when it's yours: their script in the guided rounds (plan, then
 *  react with nothing, never draft, discard nothing), the app's own bots in any other. */
function nextMove(st: HeatState): HeatMove | null {
  if (st.phase === 'plan') {
    const bot = racing(st).find(p => p.bot && !p.plan)
    const plan = bot && PLANS[`${st.round}:${bot.id}`]
    if (bot && plan) return { t: 'plan', pid: bot.id, gear: plan.gear, cards: plan.cards }
  } else if (st.phase === 'resolve' && st.turn && SCRIPTED_ROUNDS.has(st.round)) {
    const p = st.players[st.turn.pid]
    if (p?.bot) {
      if (st.turn.step === 'slipstream') return { t: 'slip', pid: p.id, yes: false }
      if (st.turn.step === 'discard') return { t: 'discard', pid: p.id, cards: [] }
      if (st.turn.step === 'react') return { t: 'endReact', pid: p.id }
    }
  }
  return botStep(st, heatRng(7 + st.round * 31 + st.turnIdx))
}

export function heatBot(st: HeatState): HeatState | null {
  const m = nextMove(st)
  return m ? applyHeatMove(st, m, heatRng(3 + st.round * 17 + st.turnIdx)) : null
}
export const heatFreeBot = (st: HeatState): HeatState | null => { const m = botStep(st); return m ? applyHeatMove(st, m) : null }
/** your move: nothing left for Priya or Moss to do */
export const heatMine = (st: HeatState) => st.phase !== 'ended' && nextMove(st) === null

export const HEAT_RULES: TutorialRules<HeatState> = {
  bot: heatBot,
  freeBot: heatFreeBot,
  myMove: heatMine,
  normalize: normalizeHeat,
  ended: st => st.phase === 'ended',
  watchHint: 'The others are about to move.',
}

// ── steps ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const me = (st: HeatState) => st.players[HEAT_ME]
const mine = (st: HeatState) => (st.turn?.pid === HEAT_ME ? st.turn : null)
const sorted = (c: HeatCard[]) => [...c].sort().join()

type Say = { title: string; text: string }
const read = (id: string, s: Say, aim?: string, place?: 'top' | 'bottom'): TutorialStep<HeatState> => ({
  id, ...s, go: 'next', ...(aim ? { aim: () => [{ sel: [aim] }] } : {}), ...(place ? { place } : {}),
})

/** Lock in the plan: gear and the cards. */
function lock(id: string, gear: HeatGear, cards: HeatCard[], s: Say): TutorialStep<HeatState> {
  return {
    id, ...s, go: 'move', hint: 'Tap Lock in.',
    aim: () => [{ sel: ['[data-heat="lock"]:not([disabled])'] }],
    accept: (p, n) => !me(p).plan && !!me(n).plan && me(n).plan!.gear === gear && sorted(me(n).plan!.cards) === sorted(cards),
    done: st => !!me(st).plan,
    play: st => submitPlan(st, HEAT_ME, gear, cards),
  }
}

/** A reaction button on your turn (it stays lit until the move is done). */
function react(id: string, hook: string, s: Say & { hint: string }, accept: (p: HeatState, n: HeatState) => boolean, done: (st: HeatState) => boolean, play: (st: HeatState) => HeatState | null): TutorialStep<HeatState> {
  return {
    id, title: s.title, text: s.text, go: 'move', hint: s.hint,
    aim: () => [{ sel: [`[data-heat="${hook}"]:not([disabled])`] }],
    accept, done, play,
  }
}

export const HEAT_TUTORIAL: TutorialDef<HeatState> = {
  game: 'heat',
  title: 'Heat: the basics',
  start: heatStart,
  steps: [
    read('hi', { title: 'A race', text: 'Two laps of the track, three cars: you, Priya and Moss. Every round you plan in secret, then the cars move one at a time, the leader first. First home wins.' }, '[data-heat="map"]'),
    read('corner', { title: 'Corners', text: 'Each corner has a speed limit. Take it faster and you pay one Heat for every point over. Run out of Heat and you spin out. Turn One is just ahead.' }, '[data-heat="pace"]'),
    read('hand', { title: 'Your hand', text: 'Seven cards. The numbers are speed. The red one is a Heat card: it does nothing but get in your way.' }, '[data-heat="hand"]'),
    {
      id: 'gear', title: 'Pick a gear', go: 'move', hint: 'Tap gear 2.',
      text: 'Your gear is how many cards you play: 2nd gear, two cards. You may change by one gear for free.',
      aim: () => [{ sel: ['[data-heat="gear:2"]:not([disabled])'] }],
      until: '[data-heat="gears"][data-gear="2"]',
    },
    read('cards', { title: 'Your cards', text: 'The two 4s are lifted: they add up to 8 Speed, which is how many spaces you will move. Tap a card to swap it.' }, '[data-heat="hand"]'),
    lock('lock', 2, ['s4', 's4'], { title: 'Lock in', text: 'Nobody sees your plan until everyone has locked theirs.' }),
    { id: 'plans', go: 'watch', title: 'Everyone plans', text: 'Priya and Moss lock in theirs. Then every gear and card turns over together.' },
    read('reveal', { title: 'The reveal', text: 'Priya is leading, so she moved first. Cars go in order of position, and now it is your turn.' }, '[data-heat="standings"]'),
    react('cool', 'react:cool', { title: 'Cool down', text: 'Gear 2 lets you cool one Heat: the card in your hand goes back into the engine, ready to spend later.', hint: 'Tap Cool down.' },
      (p, n) => !!mine(p) && !!mine(n) && mine(n)!.coolLeft < mine(p)!.coolLeft, st => mine(st)?.coolLeft === 0, st => cooldown(st, HEAT_ME, 1)),
    read('limit', { title: 'Speed 8, limit 7', text: 'Moving 8 takes you over Turn One, whose limit is 7: that costs 1 Heat. It comes out of the engine.' }, '[data-heat="crossed"]'),
    react('go', 'react:go', { title: 'Go', text: 'Boost, adrenaline and cooling are all optional. When you are done, go.', hint: 'Tap Go.' },
      (p, n) => mine(p)?.step === 'react' && !!mine(n) && mine(n)!.step !== 'react', st => mine(st)?.step !== 'react', st => endReact(st, HEAT_ME)),
    read('paid', { title: 'One Heat paid', text: 'The engine dial is down by one, and a Heat card sits in your discard pile. Heat cards come back into your hand later. Now the cleanup.' }, '[data-heat="hand"]'),
    {
      id: 'draw', title: 'Draw to seven', go: 'move', hint: 'Tap Keep them all and draw.',
      text: 'You may discard cards you do not want (not Heat or Stress). Then you draw back up to seven.',
      aim: () => [{ sel: ['[data-heat="draw"]:not([disabled])'] }],
      accept: (p, n) => p.turn?.pid === HEAT_ME && p.turn.step === 'discard' && n.turn?.pid !== HEAT_ME,
      done: st => st.turn?.pid !== HEAT_ME,
      play: st => discardAndDraw(st, HEAT_ME, []),
    },
    { id: 'moss', go: 'watch', title: 'Moss goes last', text: 'Moss, in last place, moves. Then the round is over.' },
    read('next', { title: 'A new round', text: 'Everyone has a fresh seven cards and plans again. Heat cards you pay for stay in the discard pile until your deck runs out.' }, '[data-heat="hand"]'),
    { id: 'end', go: 'end', title: 'That is the round', text: 'Play on to race to the finish, or start again. Part two has Stress, adrenaline, boosting and slipstreams.' },
  ],
}

export const HEAT_TUTORIAL_2: TutorialDef<HeatState> = {
  game: 'heat2',
  title: 'Heat: boost and slipstream',
  start: heatStart2,
  steps: [
    read('hi', { title: 'The back of the field', text: 'You are last of three, a few spaces behind. The car at the back gets help to catch up. Every trick here costs Heat or adds speed, so plan with the corner in mind.' }, '[data-heat="standings"]'),
    read('stress', { title: 'Stress cards', text: 'The X cards are Stress. They clog your hand and cannot be discarded. Play one and it flips cards from your deck until a speed card turns up, so it is a gamble.' }, '[data-heat="hand"]'),
    read('pace', { title: 'The next corner', text: 'Dust Bend, limit 3, is the one to fear. A car that cannot pay the Heat for a corner spins out: back before the line, Stress cards in its hand, and down to 1st gear.' }, '[data-heat="pace"]'),
    lock('lock', 2, ['s4', 's3'], { title: 'Lock in', text: 'Gear 2 with the 4 and the 3 is already set: 7 Speed.' }),
    { id: 'plans', go: 'watch', title: 'The others move', text: 'Moss and Priya lock in and move ahead of you.' },
    react('adr', 'react:adr', { title: 'Adrenaline', text: 'You are last, so you get adrenaline: one more space of speed, and one more cooldown.', hint: 'Tap Adrenaline.' },
      (p, n) => !!mine(n) && !mine(p)?.adrUsed && mine(n)!.adrUsed, st => !!mine(st)?.adrUsed, st => takeAdrenaline(st, HEAT_ME)),
    react('boost', 'react:boost', { title: 'Boost', text: 'Boost costs 1 Heat, once a turn. It flips your deck until a speed card shows, and adds that to your move.', hint: 'Tap Boost.' },
      (p, n) => !!mine(n) && !mine(p)?.boosted && mine(n)!.boosted, st => !!mine(st)?.boosted, st => boost(st, HEAT_ME, heatRng(5))),
    read('flip', { title: 'The flip', text: 'Cards with no speed are thrown away on the way. What it found is added to your Speed, here at the top of the screen.' }, '[data-heat="mover"]'),
    react('go', 'react:go', { title: 'Go', text: 'You finish beside Priya and Moss.', hint: 'Tap Go.' },
      (p, n) => mine(p)?.step === 'react' && mine(n)?.step === 'slipstream', st => mine(st)?.step === 'slipstream', st => endReact(st, HEAT_ME)),
    {
      id: 'slip', title: 'Slipstream', go: 'move', hint: 'Tap Yes, draft +2.',
      text: 'You are tucked in behind other cars, so you may draft: two more spaces for free, with no extra speed.',
      aim: () => [{ sel: ['[data-heat="slip:yes"]:not([disabled])'] }],
      accept: (p, n) => mine(p)?.step === 'slipstream' && !!mine(n) && mine(n)!.slipped, done: st => !!mine(st)?.slipped,
      play: st => slipstream(st, HEAT_ME, true),
    },
    read('after', { title: 'Passed them', text: 'Slipstream adds no Speed, so it never costs extra at a corner. You went from last to the front of the three.' }, '[data-heat="standings"]'),
    {
      id: 'draw', title: 'Draw to seven', go: 'move', hint: 'Tap Keep them all and draw.',
      text: 'The Stress cards stay in your hand and make it smaller. Keep them in mind when you pick a gear.',
      aim: () => [{ sel: ['[data-heat="draw"]:not([disabled])'] }],
      accept: (p, n) => p.turn?.pid === HEAT_ME && p.turn.step === 'discard' && n.turn?.pid !== HEAT_ME,
      done: st => st.turn?.pid !== HEAT_ME,
      play: st => discardAndDraw(st, HEAT_ME, []),
    },
    { id: 'end', go: 'end', title: 'That is Heat', text: 'Play on to the finish line, or start again. Watch the corners, and keep some Heat in the engine.' },
  ],
}
