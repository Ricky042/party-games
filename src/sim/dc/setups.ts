// The lobbies the simulator deals from (#113): one per DC set, built the way the tests build them.
import type { DcLength, DcState } from '../../types/dc'
import {
  buildDcPlayer, buildInitialDcState, setDcBaseOptions, setDcOptions,
} from '../../utils/dcLogic'

export const SET_KEYS = ['base', 'bn', 'bnPrinted', 'wol', 'jld', 'wolAges', 'saltroad', 'forge'] as const
export type SetKey = typeof SET_KEYS[number]

/** Players each set seats. */
export const PLAYERS: Record<SetKey, [number, number]> = {
  base: [2, 5], bn: [2, 5], bnPrinted: [2, 5], wol: [2, 5], jld: [2, 5], wolAges: [2, 5], saltroad: [2, 5], forge: [2, 5],
}

/** The CLI's names for a set: its key, or 'dc' for the base set. */
export function setKeyOf(name: string): SetKey | null {
  if (name === 'dc') return 'base'
  return (SET_KEYS as readonly string[]).includes(name) ? name as SetKey : null
}

// `--pool balanced` (any lab command), or WOL_POOL=balanced: the 'wol' set is dealt as War of Light Balanced (wlPool 'balanced': War of
// Light's cards with src/data/wolBalanced.json laid over them). Set once at start-up, then inherited by the workers' environment, so
// every game of the run is a Balanced game and the set key, and so every metric keyed on 'wol', stays the same.
{ const i = process.argv.indexOf('--pool'); if (i >= 0 && process.argv[i + 1] === 'balanced') process.env.WOL_POOL = 'balanced' }
export const balancedPool = (): boolean => process.env.WOL_POOL === 'balanced'

export interface SetupOptions {
  /** deal War of Light as War of Light Balanced (default: the run's --pool) */
  balanced?: boolean
  /** the base set's hero draft (Blackest Night and War of Light draft by default; the base set doesn't) */
  draft?: boolean
  /** Justice League Dark's length */
  length?: DcLength
  /** heroes named for the seats, in seat order ('' leaves the deal's); with the draft off the deal is uniform */
  heroes?: string[]
}

/** A lobby of `players` seats (p0 the host) for this set, ready for startDc. */
export function lobbyFor(set: SetKey, players: number, o: SetupOptions = {}): DcState {
  const [min, max] = PLAYERS[set]
  if (players < min || players > max) throw new Error(`${set} seats ${min} to ${max} players, not ${players}`)
  let st = buildInitialDcState('SIM', 'p0', 'P0')
  for (let i = 1; i < players; i++) {
    st.players[`p${i}`] = buildDcPlayer(`p${i}`, `P${i}`, false, i)
    st.seatOrder.push(`p${i}`)
  }
  const draft = o.draft === undefined ? {} : { draft: o.draft }
  const must = (s: DcState | null) => { if (!s) throw new Error(`can't set up ${set}`); return s }
  if (set === 'base') st = must(setDcBaseOptions(st, { ...draft }))
  else if (set === 'bn') st = must(setDcBaseOptions(st, { bn: true, ...draft }))
  else if (set === 'bnPrinted') st = must(setDcBaseOptions(st, { bn: true, printed: true, ...draft }))
  else if (set === 'wol') st = must(setDcBaseOptions(st, (o.balanced ?? balancedPool()) ? { balanced: true, ...draft } : { wol: true, ...draft }))
  else if (set === 'wolAges') st = must(setDcBaseOptions(st, { wol: true, ages: true, ...draft }))
  else if (set === 'saltroad') st = must(setDcBaseOptions(st, { saltroad: true, ...draft }))
  else if (set === 'forge') st = must(setDcBaseOptions(st, { forge: true, ...draft }))
  else if (set === 'jld') st = must(setDcOptions(st, 'jld', o.length ?? 'standard'))
  return st
}
