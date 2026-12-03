// Last Light's Bonds: what the team has done this round, against what each Bond asks. The same reading drives the
// sockets filling live on every phone and the host's reveal.
import type { WlColour } from '../../data/dcWolCards'
import type { LlBond, LlPlayer, LlState } from '../../types/lastLight'
import { llFoe } from '../../data/llFoes'
import { deliriumCount, titheCount } from './ops'

/** A Bond's number for this many players (1 to 4). */
export const bondN = (b: LlBond, players: number) => b.n[Math.max(0, Math.min(3, players - 1))]

/** Colours played this round by anyone (a dark colour's cards never count). */
export function coloursPlayed(players: LlPlayer[]): WlColour[] {
  const s = new Set<WlColour>()
  for (const p of players) for (const [c, n] of Object.entries(p.tally.colours)) if ((n ?? 0) > 0) s.add(c as WlColour)
  return [...s]
}

export interface BondRead {
  /** what the team (or the best player, for ONE) has */
  value: number
  need: number
  met: boolean
  /** each player's part, by id */
  by: Record<string, number>
}

/** What one player adds to a Bond this round. */
function partOf(b: LlBond, p: LlPlayer): number {
  const t = p.tally
  switch (b.k) {
    case 'will': case 'champion': return t.power
    case 'light': return b.colour ? t.colours[b.colour] ?? 0 : 0
    case 'spectrum': return Object.values(t.colours).filter(n => (n ?? 0) > 0).length
    case 'madness': return t.madness
    case 'undying': return t.undying
    case 'devour': return t.devour
    case 'resurrect': return t.resurrect
    case 'strike': return t.attacks
    case 'raid': return t.raid
    case 'mill': return t.mill >= (b.at ?? 4) ? 1 : 0
    case 'delirium': return deliriumCount(p) >= (b.at ?? 4) ? 1 : 0
    case 'tithe': return titheCount(p) >= (b.at ?? 8) ? 1 : 0
  }
}

/** One Bond, read from the players' tallies. `raid`: Power already poured in, earlier rounds. */
export function readBond(b: LlBond, players: LlPlayer[], raid = 0): BondRead {
  const by: Record<string, number> = {}
  for (const p of players) by[p.id] = partOf(b, p)
  const parts = Object.values(by)
  let value: number
  if (b.who === 'one') value = Math.max(0, ...parts)
  else if (b.k === 'spectrum') value = coloursPlayed(players).length
  else value = parts.reduce((a, n) => a + n, 0)
  if (b.k === 'raid') value += raid
  let need = bondN(b, players.length)
  if (b.lessPerColour) need = Math.max(1, need - b.lessPerColour * coloursPlayed(players).length)
  return { value, need, met: value >= need, by }
}

/** The players in seat order. */
export const seated = (st: LlState): LlPlayer[] => st.seatOrder.map(id => st.players[id]).filter(Boolean)

/** Every Bond of the fight on now, read live. */
export function readFight(st: LlState): BondRead[] {
  if (!st.fight) return []
  const foe = llFoe(st.fight.foe)
  const ps = seated(st)
  return foe.bonds.map(b => readBond(b, ps, st.fight!.raid))
}

/** Krona's Shared Clock: how many cards the team may still play this round (Infinity with any other foe). */
export function playsLeft(st: LlState): number {
  if (!st.fight) return Infinity
  const foe = llFoe(st.fight.foe)
  if (!foe.cap) return Infinity
  const ps = seated(st)
  const cap = foe.cap[Math.max(0, Math.min(3, ps.length - 1))]
  return Math.max(0, cap - ps.reduce((n, p) => n + p.tally.played, 0))
}
