// Tend's tutorial (/#/tutorials/tend), two parts on the real Valley Road screens, nobody to play against.
// Part one, round 1 on your own: the neighbor cards, choosing two task cards, two Tend tasks (till six squares, plant a
// small crop), finishing the round and turning it. Part two, round 5 with Priya (a seat that has already finished and
// has left you a gift): claiming the gift, a Chop task (dig a log), a Fish task (cast, catch), selling, paying the
// upgraded rod at the Shop, then the round turns to 6 and the first season is scored. Every move goes through the
// engine; registry.test.ts and tend.test.ts play each part through the rules.
import type { TendState } from '../types/tend'
import { FARM_COLS, FARM_LAYOUT, FARM_ROWS } from '../data/tend/sheets'
import { buildInitialTendState, buildTendPlayer, advanceRound, chooseTasks, finishRound, normalizeTend, setPlay, startTend } from '../utils/tend/tendLogic'
import { claimGifts, drawOffer, finishNeighbor, pendingGifts, pickOffer } from '../utils/tend/tendNeighbors'
import { TASK_CARD_BY_ID } from '../utils/tend/tendRound'
import { countTilled, plant, squareAt, till } from '../utils/tend/tendFarm'
import { claimTop, dig, topDone, type TendPlay } from '../utils/tend/tendTask'
import { catchFish, setFishTarget } from '../utils/tend/tendFishing'
import { generateScratchCard, withScratchSeed } from '../utils/tend/tendScratch'
import { areaMarks, spendOn, unlockCount } from '../utils/tend/tendAreas'
import { TEND_AREA_BY_ID } from '../data/tend/sheets'
import { newSheet, sellValue } from '../utils/tend/tendSheet'
import { getStoredName } from '../utils/roomCode'
import type { Aim, TutorialDef, TutorialRules, TutorialStep } from './types'

export const TEND_ME = 'p0'
export const TEND_THEM = 'p1'

const storedName = () => { try { return getStoredName().trim() || 'You' } catch { return 'You' } }
export function tendRng(seed: number) {
  let s = seed
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
}

/** Nobody plays against you, so there is nobody to wait for: the rules have no opponent. */
export const TEND_RULES: TutorialRules<TendState> = {
  bot: () => null,
  freeBot: () => null,
  myMove: () => true,
  normalize: normalizeTend,
  ended: st => st.phase === 'ended',
  watchHint: '',
}

// ---------------------------------------------------------------- the rigged table

const TENDING = ['starter-tending-1', 'starter-tending-2']
const FACE_UP_1 = [...TENDING, 'starter-chopping-1', 'starter-fishing-1', 'starter-mining-1']
const FACE_UP_2 = ['starter-chopping-1', 'starter-fishing-1', ...TENDING, 'starter-mining-1']

/** the first block of open farm squares near the middle that is `rows` by `cols`: its top-left corner */
function openBlock(rows: number, cols: number): [number, number] {
  const sheet = newSheet()
  const ok = (r0: number, c0: number) => {
    for (let r = r0; r < r0 + rows; r++) for (let c = c0; c < c0 + cols; c++) if (r >= FARM_ROWS || c >= FARM_COLS || FARM_LAYOUT[r][c] !== '#' || squareAt(sheet, r, c) !== '.') return false
    return true
  }
  for (const r0 of [5, 6, 4, 7, 3, 8, 2, 9]) for (const c0 of [4, 5, 3, 6, 2, 7]) if (ok(r0, c0)) return [r0, c0]
  throw new Error('no open block on the farm')
}
/** six squares to till (two rows of three), and the 2x2 inside it that the small crop goes on */
export const TILL_AT = openBlock(2, 3)
export const TILL_SQUARES: Array<[number, number]> = [0, 1].flatMap(r => [0, 1, 2].map(c => [TILL_AT[0] + r, TILL_AT[1] + c] as [number, number]))
export const CROP_AT: [number, number] = [TILL_AT[0], TILL_AT[1]]
const CROP_SQUARES: Array<[number, number]> = [0, 1].flatMap(r => [0, 1].map(c => [CROP_AT[0] + r, CROP_AT[1] + c] as [number, number]))

/** a scratch card whose top row hides a plain log, and the square of it */
const DIG_SEED = (() => {
  for (let seed = 1; seed < 500; seed++) if (generateScratchCard(seed).woods[0].includes('w')) return seed
  throw new Error('no card with a log in its top row')
})()
export const DIG_AT: [number, number] = [0, generateScratchCard(DIG_SEED).woods[0].indexOf('w')]
const digIndex = DIG_AT[0] * 7 + DIG_AT[1]
/** the pond's top left square: a blue sea creature (1 coin); black 1, white 1 names it */
const POND_AT: [number, number] = [0, 0]

const GIFT = 'nb-pineapple'

function table(seats: 1 | 2, faceUp: string[]): TendState {
  const lobby = buildInitialTendState('LEARN', TEND_ME, storedName())
  if (seats === 2) { lobby.players[TEND_THEM] = buildTendPlayer(TEND_THEM, 'Priya', false, 1); lobby.seatOrder.push(TEND_THEM) }
  const st = startTend(lobby, tendRng(5))!
  st.players[TEND_ME].sheet = withScratchSeed(st.players[TEND_ME].sheet, DIG_SEED)
  st.table = { ...st.table!, faceUp }
  return st
}

/** Round 1, alone: the neighbor cards still to draw, five task cards face up. */
export function tendStart(): TendState {
  const st = table(1, FACE_UP_1)
  st.createdAt = 0
  return st
}

/** Round 5 with Priya, who has finished the round and left you a pineapple card; your places already hold cards. */
export function tendStart2(): TendState {
  const st = table(2, FACE_UP_2)
  // a new stamp each time, so the first season's scoring (kept once per game on a phone) shows again on Start again
  st.createdAt = Date.now()
  st.table = { ...st.table!, round: 5 }
  const me = st.players[TEND_ME]
  me.hand = ['nb-blue-sea-creature-or-yellow-fish', 'nb-orange-nest']
  me.nbRound = 4
  me.doneRound = 4
  const her = st.players[TEND_THEM]
  her.hand = ['nb-exo-wood', 'nb-pineapple']
  her.gifted = ['', `${GIFT}@4`]
  her.nbRound = 5
  her.doneRound = 5
  return st
}

// ---------------------------------------------------------------- helpers

const me = (st: TendState) => st.players[TEND_ME]
const playOf = (st: TendState): TendPlay => { const p = me(st); return { sheet: p.sheet, tray: p.tray, work: p.work, cards: p.cards, free: p.free } }
const put = (st: TendState, pl: TendPlay | null) => (pl ? setPlay(st, TEND_ME, pl) : null)
const one = (sel: string): Aim[] => [{ sel: [sel] }]
const on = (sel: string) => `${sel}:not([disabled])`
const sq = ([r, c]: [number, number]) => `[data-tend="sq:${r}_${c}"]`
const traySize = (st: TendState) => me(st).tray.length
const count = (st: TendState, good: string) => me(st).tray.filter(g => g === good).length
const handFull = (st: TendState, side: 0 | 1) => !!me(st).hand[side]
const aimed = (id: string, aim: (st: TendState) => Aim[]) => ({ id, aim })
void aimed

type Words = { title: string; text: string; hint?: string }

/** draw two cards for a place, then keep one: two taps, the first ringed until it is done */
function neighbor(id: string, side: 0 | 1, s: Words): TutorialStep<TendState> {
  return {
    id, ...s, go: 'move',
    aim: () => [{ sel: [on('[data-tend="keep"]')], hint: 'Tap the card you want to keep.' }, { sel: [on('[data-tend="nbDraw"]')], hint: 'Tap Draw two.' }],
    accept: (p, n) => handFull(n, side) !== handFull(p, side) || (n.players[TEND_ME].offer.length > 0 && p.players[TEND_ME].offer.length === 0),
    done: st => handFull(st, side),
    play: st => (me(st).offer.length ? pickOffer(st, TEND_ME, me(st).offer[0]) : drawOffer(st, TEND_ME, tendRng(3 + side))),
  }
}

/** choose two task cards: tap one, tap the other, then Take these two */
function choose(id: string, a: string, b: string, s: Words): TutorialStep<TendState> {
  const pressed = (x: string) => `body:has([data-tend="task:${x}"][aria-pressed="true"])`
  return {
    id, ...s, go: 'move',
    aim: () => [
      { sel: [on('[data-tend="take"]')], hint: 'Tap Take these two.' },
      { sel: [`${pressed(a)} [data-tend="task:${b}"]`, `${pressed(b)} [data-tend="task:${a}"]`], hint: 'Tap the second card.' },
      { sel: [`[data-tend="task:${a}"]`, `[data-tend="task:${b}"]`], hint: 'Tap the two lit cards.' },
    ],
    accept: (p, n) => p.players[TEND_ME].picks.length === 0 && n.players[TEND_ME].picks.length === 2 && n.players[TEND_ME].picks.includes(a) && n.players[TEND_ME].picks.includes(b),
    done: st => me(st).picks.length === 2,
    play: st => chooseTasks(st, TEND_ME, [a, b]),
  }
}

/** start a task from a card: open the Tasks sheet, then tap Do <task> */
function startTaskStep(id: string, task: 'tend' | 'chop' | 'fish', s: Words): TutorialStep<TendState> {
  return {
    id, ...s, go: 'move',
    aim: () => [{ sel: [on(`[data-tend="do:${task}"]`)], hint: 'Tap the lit button.' }, { sel: [on('[data-task-card]')], hint: 'Tap your tasks.' }],
    accept: (p, n) => !me(p).work && me(n).work?.task === task,
    done: st => me(st).work?.task === task,
    play: st => {
      const p = me(st)
      const i = [0, 1].find(k => !topDone(p.cards, k) && TASK_CARD_BY_ID[p.picks[k]]?.top.includes(task))
      return i === undefined ? null : put(st, claimTop(playOf(st), TASK_CARD_BY_ID[p.picks[i]], i, 0))
    },
  }
}

const doneTask = (id: string, task: string, s: Words): TutorialStep<TendState> => ({
  id, ...s, go: 'move', hint: 'Tap the lit button.',
  aim: () => one('[data-tend="taskDone"]'),
  accept: (p, n) => me(p).work?.task === task && !me(n).work,
  done: st => !me(st).work,
  play: st => put(st, { ...playOf(st), work: null }),
})

const finish = (id: string, round: number, s: Words): TutorialStep<TendState> => ({
  id, ...s, go: 'move', hint: 'Tap Finish round.',
  aim: () => one('[data-tend="finish"]'),
  accept: (p, n) => me(p).doneRound < round && me(n).doneRound >= round,
  done: st => me(st).doneRound >= round,
  play: st => finishRound(st, TEND_ME),
})

const turn = (id: string, round: number, s: Words): TutorialStep<TendState> => ({
  id, ...s, go: 'move', hint: 'Tap Next round.',
  aim: () => [{ sel: [on('[data-tend="next"]')] }],
  accept: (p, n) => p.table!.round === round && n.table!.round === round + 1,
  done: st => st.table!.round > round,
  play: st => advanceRound(st, tendRng(9)),
})

// ---------------------------------------------------------------- part one

export const TEND_TUTORIAL: TutorialDef<TendState> = {
  game: 'tend',
  title: 'Tend: a round',
  start: tendStart,
  steps: [
    { id: 'hi', go: 'next', title: 'A season in the valley',
      text: 'You farm, chop, mine and fish for twelve rounds, on a sheet of your own. Each round you take two task cards and do what they say. Nobody takes your cards: everyone plays at once, and the points come from what your sheet holds at the end.' },
    neighbor('nbLeft', 0, { title: 'Neighbor cards', text: 'Every round starts with your neighbors. Draw two cards for the track on your left and keep one: it shows a good your neighbor would like. The other is discarded.' }),
    neighbor('nbRight', 1, { title: 'And your right', text: 'The same for the track on your right. Later, a card you give away crosses boxes on your track, and your neighbor collects the good it shows.' }),
    {
      id: 'nbDone', go: 'move', title: 'Done with neighbors', hint: 'Tap Done with neighbors.',
      text: 'With a card on each side, the neighbors are done for this round.',
      aim: () => one(on('[data-tend="nbDone"]')),
      accept: (p, n) => me(p).nbRound < 1 && me(n).nbRound >= 1, done: st => me(st).nbRound >= 1,
      play: st => finishNeighbor(st, TEND_ME),
    },
    choose('choose', TENDING[0], TENDING[1], { title: 'The Morning post', text: 'Five cards are face up. Take two. Each gives a task to do: Tending works your farm, Chopping, Mining and Fishing send you out. These two are both Tending.' }),
    { id: 'road', go: 'next', title: 'The road', aim: () => one('nav[aria-label="The road"]'),
      text: 'This is your valley: the Woods, your Farm, the Pond, the Mines, the Shop and the Depot. A task works at its own stop, and the stage carries you there.' },
    {
      id: 'shop', go: 'move', title: 'The Shop', hint: 'Tap the Shop.',
      text: 'The Shop holds the boxes you pay for: more trellises, animals, better tools, energy. You pay a box with the goods in your hand. Have a look.',
      aim: () => one('[data-stop="shop"]'), until: '[data-stop="shop"][aria-current="location"]',
    },
    startTaskStep('tend1', 'tend', { title: 'Do a Tending task', text: 'Open your tasks and start the first Tending. It gives you one action, and tilling, planting and watering each cost one.' }),
    {
      id: 'till', go: 'move', title: 'Till', hint: 'Tap the lit block.',
      text: 'Crops need tilled soil. Tilling marks six empty squares at once for one action: pick the six lit squares, then tap Till.',
      aim: () => [
        { sel: [on('[data-tend="apply"]')], hint: 'Tap Till 6.' },
        { sel: TILL_SQUARES.map(s => `body:has([data-tend="mode:till"]) ${sq(s)}`), hint: 'Tap the six squares.' },
        { sel: [on('[data-tend="tool:till"]')], hint: 'Tap Till.' },
      ],
      accept: (p, n) => countTilled(me(n).sheet) === countTilled(me(p).sheet) + 6 && me(n).work?.left === 0,
      done: st => countTilled(me(st).sheet) >= 6,
      play: st => {
        const pl = playOf(st), t = till(pl.sheet, TILL_SQUARES, 6)
        return t && pl.work ? put(st, { ...pl, sheet: t, work: { ...pl.work, left: pl.work.left - 1 } }) : null
      },
    },
    doneTask('taskDone1', 'tend', { title: 'Done with Tending', text: 'That was the one action. Whatever is left of a task is lost, so tell the game you are done.' }),
    startTaskStep('tend2', 'tend', { title: 'The second Tending', text: 'Your other card is a Tending too. Start it, the same way.' }),
    {
      id: 'plant', go: 'move', title: 'Plant', hint: 'Tap the lit squares.',
      text: 'A small crop covers a 2 by 2 of tilled soil. Choose Plant, then Small, then tap the lit block.',
      aim: () => [
        { sel: CROP_SQUARES.map(s => `body:has([data-tend="mode:place"]) ${sq(s)}`), hint: 'Tap the lit squares.' },
        { sel: [on('[data-tend="tool:crop-s"]')], hint: 'Tap Small.' },
        { sel: [on('[data-tend="tool:plant"]')], hint: 'Tap Plant.' },
      ],
      accept: (p, n) => Object.keys(me(n).sheet.dice).length === Object.keys(me(p).sheet.dice).length + 1 && me(n).work?.left === 0,
      done: st => Object.keys(me(st).sheet.dice).length >= 1,
      play: st => {
        const pl = playOf(st), t = plant(pl.sheet, 'crop-s', CROP_AT[0], CROP_AT[1])
        return t && pl.work ? put(st, { ...pl, sheet: t, work: { ...pl.work, left: pl.work.left - 1 } }) : null
      },
    },
    doneTask('taskDone2', 'tend', { title: 'Done again', text: 'The crop is in. Tap Done once more.' }),
    { id: 'grow', go: 'next', title: 'It grows', aim: () => one('[data-tend="board"]'),
      text: 'Watering ticks a crop up a face, and so does the growth phase. When a face shows its good, you harvest it. Anything you gain must be spent at once: on a box at the Shop, sold for coins, or placed in the Depot. Goods left at the end of the round are lost.' },
    finish('finish', 1, { title: 'Finish the round', text: 'Nothing left to do this round. Finish it.' }),
    turn('next', 1, { title: 'Turn the round', text: 'Everyone is finished, so the host turns the round. With friends you wait for them; here it is just you.' }),
    { id: 'end', go: 'end', place: 'top', title: 'That is a round',
      text: 'Twelve rounds, three seasons, each scored on a card. Part two goes further: gifts, digging, fishing and the first season’s scoring.' },
  ],
}

// ---------------------------------------------------------------- part two

const rod = (st: TendState) => me(st).sheet
const rodMarks = (st: TendState) => areaMarks(rod(st), TEND_AREA_BY_ID['rod-1']).split('').filter(m => m === '1').length

export const TEND_TUTORIAL_2: TutorialDef<TendState> = {
  game: 'tend2',
  title: 'Tend: gifts, digging, fishing',
  start: tendStart2,
  steps: [
    { id: 'hi', go: 'next', title: 'Round five',
      text: 'Back in the valley a few rounds on, with Priya next to you. She has already finished the round, so nothing waits on her. She has left you a card.' },
    {
      id: 'claim', go: 'move', title: 'A gift', hint: 'Tap Take the gift.',
      text: 'A card you give a neighbor is theirs to collect next round. Priya gave you a pineapple: it goes straight into your hand.',
      aim: () => one(on('[data-tend="claim"]')),
      accept: (p, n) => pendingGifts(p, TEND_ME).length > 0 && pendingGifts(n, TEND_ME).length === 0 && count(n, 'pineapple') === 1,
      done: st => pendingGifts(st, TEND_ME).length === 0,
      play: st => claimGifts(st, TEND_ME, {})?.state ?? null,
    },
    {
      id: 'nbDone', go: 'move', title: 'Done with neighbors', hint: 'Tap Done with neighbors.',
      text: 'Both your places still hold a card, so you are ready for the tasks.',
      aim: () => one(on('[data-tend="nbDone"]')),
      accept: (p, n) => me(p).nbRound < 5 && me(n).nbRound >= 5, done: st => me(st).nbRound >= 5,
      play: st => finishNeighbor(st, TEND_ME),
    },
    choose('choose', 'starter-chopping-1', 'starter-fishing-1', { title: 'Chop and fish', text: 'This round you go out: Chopping in the woods and Fishing at the pond.' }),
    { id: 'cards', go: 'next', title: 'Your neighbor cards', aim: () => one('[data-tend="neighborsBtn"]'),
      text: 'The two cards you hold sit here. Give one away and it crosses boxes on your own track at once, whatever the card shows, and your neighbor collects the good next round. Holding a card back keeps it for later.' },
    startTaskStep('chop', 'chop', { title: 'Start Chopping', text: 'Open your tasks and start the Chopping. It sends you to the woods.' }),
    {
      id: 'dig', go: 'move', title: 'Dig', hint: 'Tap the lit square.',
      text: 'The woods are a scratch-off card. You may dig in the top row, or next to a square already dug. The top four rows cost one action each, the bottom four two. This square hides a log.',
      aim: () => one(on(`[data-cell="${digIndex}"]`)),
      accept: (p, n) => count(n, 'wood') === count(p, 'wood') + 1, done: st => count(st, 'wood') >= 1,
      play: st => put(st, dig(playOf(st), 'woods', DIG_AT[0], DIG_AT[1])?.play ?? null),
    },
    doneTask('chopDone', 'chop', { title: 'Done chopping', text: 'The log is in your hand. That was the one action.' }),
    startTaskStep('fish', 'fish', { title: 'Start Fishing', text: 'Now the Fishing card. It takes you to the pond.' }),
    {
      id: 'dice', go: 'move', title: 'Name a square', hint: 'Tap the lit dice.',
      text: 'Two dice name a square of the water: the black die picks the row, the white die the column. Set black to 1 and white to 1. (Or tap Roll for me.)',
      aim: () => [
        { sel: [`body:has([data-tend="black:1"][aria-pressed="true"]) ${on('[data-tend="white:1"]')}`], hint: 'Now white 1.' },
        { sel: [on('[data-tend="black:1"]')], hint: 'Tap black 1.' },
      ],
      until: `[data-water="${POND_AT[0] * 5 + POND_AT[1]}"][aria-label*="cast here"]`,
    },
    {
      id: 'cast', go: 'move', title: 'Cast', hint: 'Tap the lit square.',
      text: 'Row 1, column 1. Tap it to cast there: the roll is fixed for the whole task.',
      aim: () => one(on(`[data-water="${POND_AT[0] * 5 + POND_AT[1]}"]`)),
      accept: (p, n) => !me(p).work?.fish && !!me(n).work?.fish, done: st => !!me(st).work?.fish,
      play: st => put(st, setFishTarget(playOf(st), 'pond', 1, 1, POND_AT[0], POND_AT[1])),
    },
    {
      id: 'catch', go: 'move', title: 'Catch', hint: 'Tap the lit square.',
      text: 'Each action catches the good on one square of the area you cast. A better rod widens it, up to a 3 by 3.',
      aim: () => one(on(`[data-water="${POND_AT[0] * 5 + POND_AT[1]}"]`)),
      accept: (p, n) => count(n, 'blue-sea-creature') === count(p, 'blue-sea-creature') + 1, done: st => count(st, 'blue-sea-creature') >= 1,
      play: st => put(st, catchFish(playOf(st), POND_AT[0], POND_AT[1])?.play ?? null),
    },
    doneTask('fishDone', 'fish', { title: 'Done fishing', text: 'You hold a log, a pineapple and a blue sea creature. Nothing is stored between rounds, so spend them now.' }),
    sell('sellPine', 'pineapple', { title: 'Sell the pineapple', text: 'Tap a good in your hand to see what it can do. A pineapple sells for 2 coins.' }),
    sell('sellFish', 'blue-sea-creature', { title: 'And the sea creature', text: 'The blue sea creature sells for 1 coin. That makes three.' }),
    {
      id: 'shop', go: 'move', title: 'The Shop', hint: 'Tap the Shop.',
      text: 'Upgraded rod: a log and three coins. That is just what you hold.',
      aim: () => one('[data-stop="shop"]'), until: '[data-stop="shop"][aria-current="location"]',
    },
    {
      id: 'rod', go: 'move', title: 'Pay for the rod', hint: 'Tap the lit line.',
      text: 'Tap the line: each tap crosses one box and uses the good that fits it. When all four are crossed the upgrade is yours, and every cast covers a wider area.',
      aim: () => one(on('[data-tend="line:rod-1:0"]')),
      accept: (p, n) => rodMarks(n) === rodMarks(p) + 1 && traySize(n) === traySize(p) - 1,
      done: st => unlockCount(rod(st), 'rod-1') > 0,
      play: st => {
        const pl = playOf(st)
        for (const good of ['wood', 'coin']) {
          const at = pl.tray.indexOf(good)
          const r = at >= 0 ? spendOn(pl.sheet, 'rod-1', 0, good) : null
          if (r) return put(st, { ...pl, sheet: r.sheet, tray: pl.tray.filter((_g, i) => i !== at) })
        }
        return null
      },
    },
    finish('finish', 5, { title: 'Finish the round', text: 'Your hand is empty, so nothing is lost. Finish round five.' }),
    turn('next', 5, { title: 'Turn the round', text: 'Priya is finished too, so you can turn the round.' }),
    {
      id: 'season', go: 'move', title: 'Season one is scored', hint: 'Tap On to round 6.',
      text: 'After round five the first season is scored against its objective card, once for everyone. The three seasons’ points are added to the end count with your cargo, stalls and badges.',
      // round 6 opens on the neighbor page; the season is scored once you're done with it
      aim: () => [{ sel: ['[data-tend="seasonDone"]'] }, { sel: [on('[data-tend="nbDone"]')], hint: 'Tap Done with neighbors: the season is scored next.' }],
      until: '[data-tend="take"]',
    },
    { id: 'end', go: 'end', place: 'top', title: 'That is Tend',
      text: 'Six more rounds to go, then two more seasons and the last neighbor gifts. Play on if you like, or start again.' },
  ],
}

/** sell a good for its coins: tap it in your hand, then Sell */
function sell(id: string, good: string, s: Words): TutorialStep<TendState> {
  return {
    id, ...s, go: 'move',
    aim: () => [{ sel: [on('[data-tend="opt:sell"]')], hint: 'Tap Sell.' }, { sel: [`[data-hand-good="${good}"]`], hint: 'Tap the good.' }],
    accept: (p, n) => count(n, good) === count(p, good) - 1 && count(n, 'coin') === count(p, 'coin') + sellValue(good),
    done: st => count(st, good) === 0,
    play: st => {
      const pl = playOf(st), at = pl.tray.indexOf(good)
      if (at < 0) return null
      return put(st, { ...pl, tray: [...pl.tray.filter((_g, i) => i !== at), ...Array<string>(sellValue(good)).fill('coin')] })
    },
  }
}
