// Heat's real screens and the design lab share one set of components. In the lab there is no live room (the context is
// null and every control works on local pretend state); in a real room HeatGameScreen provides this, and the controls
// call it instead. Screens never write to Firebase themselves: `move` is `game.heatMove`. docs/games/heat.md
import { createContext, useContext } from 'react'
import type { HeatState } from '../../types/heat'

export interface HeatLive {
  /** apply a pure move to the newest state and write it (false when the engine refused it) */
  move: (fn: (s: HeatState) => HeatState | null) => Promise<boolean>
  /** this phone runs the room: the host's (or any seat in solo test mode) */
  runsRoom: boolean
  /** this phone's driver is the host seat */
  amHost: boolean
  /** open the menu and rules sheet */
  openMenu: () => void
  /** leave (or, for the host, close) the room: the screen asks first */
  onLeave: () => void
  leaveLabel: string
  /** the host's phone plays this away driver's turn (or plan) with a bot */
  driveFor: (pid: string) => void
}

export const HeatLiveCtx = createContext<HeatLive | null>(null)
export const useLive = () => useContext(HeatLiveCtx)

/** The last plan this driver locked in, so "tap to change" brings the same cards and gear back. */
let saved: { room: string; round: number; pid: string; gear: number; cards: string[] } | null = null
export const rememberPlan = (room: string, round: number, pid: string, gear: number, cards: string[]) => { saved = { room, round, pid, gear, cards } }
export const recallPlan = (room: string, round: number, pid: string) => (saved && saved.room === room && saved.round === round && saved.pid === pid ? saved : null)

/** Share the room's join link: the phone's share sheet, or copy it. Returns true when it was copied. */
export async function shareRoom(code: string): Promise<boolean> {
  const url = `${window.location.origin}${window.location.pathname}?join=${encodeURIComponent(code)}`
  const text = `Join my Party Games room. The code is ${code}.`
  try {
    if (navigator.share) { await navigator.share({ title: 'Party Games', text, url }); return false }
  } catch { return false }
  try { await navigator.clipboard.writeText(`${text} ${url}`); return true } catch { return false }
}
