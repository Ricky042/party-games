// The Crucible lab's tables, built from real play: a bot table whose host seat ('h') is made human, then moved on
// with crHostStep (standing in for 'h' as an away seat) until the moment each scenario wants. Pure, so a test can
// check every one of them builds.
import type { CrState } from '../types/crucible'
import type { CrLabOpen } from './CrGameScreen'
import { crCard } from '../data/crucible'
import type { CrCommission } from '../data/crucible'
import { addBot, buildInitialCrState, crHostStep, picksDue, tossDue } from '../utils/crucible/crucibleLogic'
import { botTable } from '../utils/crucible/crSim'
import { canDeliver, essTotal, keepCap, reserveCap } from '../utils/crucible/ops'

export interface CrScenario { id: string; label: string; open?: CrLabOpen; build: () => CrState }

const ME = 'h'
const AWAY = new Set([ME])
const MAX_STEPS = 6000

function table(seed: number): CrState {
  const st = botTable(['medium', 'medium', 'easy', 'medium'], seed, 4)
  delete st.players[ME].bot
  st.players[ME].name = 'Ada'
  return st
}

/** Play on from a fresh table until `want` holds (checked before every step), or null. */
function playUntil(seed: number, want: (st: CrState) => boolean): CrState | null {
  let st: CrState | null = table(seed)
  for (let i = 0; st && i < MAX_STEPS; i++) {
    if (want(st)) return st
    st = crHostStep(st, AWAY, 0)
  }
  return null
}

/** The first seed (from 1) whose game reaches `want`. */
function find(want: (st: CrState) => boolean, seeds = 80): CrState {
  for (let seed = 1; seed <= seeds; seed++) {
    const st = playUntil(seed, want)
    if (st) return st
  }
  throw new Error('No seed reaches this scenario')
}

const myTurn = (st: CrState) => st.phase === 'brew' && st.turn?.pid === ME
const deliverable = (st: CrState) => {
  const p = st.players[ME]
  const ids = [...st.board.map(b => b.id), ...p.reserve.filter(id => crCard(id).kind === 'commission')]
  return ids.some(id => canDeliver(st, p, crCard(id) as CrCommission))
}

export const CR_SCENARIOS: CrScenario[] = [
  {
    id: 'lobby', label: 'Lobby',
    build: () => {
      let st = buildInitialCrState('BREW', ME, 'Ada', 7)
      st = addBot(st, 'medium')!
      st = addBot(st, 'easy')!
      return st
    },
  },
  { id: 'draft-first', label: 'Draft: first pick', build: () => table(3) },
  {
    id: 'take-two', label: 'Draft: take two',
    build: () => find(st => st.phase === 'draft' && st.age > 1 && st.draftRound === 0 && st.players[ME].takeTwo && !st.players[ME].pick.length),
  },
  {
    id: 'toss', label: 'Draft: Reserve full', open: { toss: true },
    build: () => {
      const st = table(5)
      // stuff the Reserve from the Age III pool so this pick must toss one
      const p = st.players[ME]
      const need = reserveCap(p) - p.reserve.length
      p.reserve.push(...st.pools.draft3.splice(0, need))
      if (tossDue(p, picksDue(st, ME)) < 1) throw new Error('The Reserve is not full')
      return st
    },
  },
  { id: 'brew-start', label: 'Brew: your turn starts', build: () => find(st => myTurn(st) && st.turn!.played.length === 0 && st.turn!.tapped.length === 0) },
  { id: 'mid-turn', label: 'Brew: mid-turn', build: () => find(st => myTurn(st) && st.turn!.played.length >= 2 && essTotal(st.players[ME].pool) >= 2) },
  { id: 'deliverable', label: 'Brew: an order to deliver', build: () => find(st => myTurn(st) && deliverable(st)) },
  {
    id: 'keep', label: 'Brew: keep sheet', open: { sheet: 'keep' },
    build: () => find(st => myTurn(st) && st.players[ME].hand.length === 0 && essTotal(st.players[ME].pool) > keepCap(st, st.players[ME])),
  },
  { id: 'off-turn', label: 'Brew: off turn', build: () => find(st => st.phase === 'brew' && st.age >= 2 && st.turn?.pid !== ME) },
  { id: 'end', label: 'The end', build: () => find(st => st.phase === 'over', 3) },
]

export const crScenario = (id: string | null | undefined) => CR_SCENARIOS.find(s => s.id === id) ?? CR_SCENARIOS[1]
