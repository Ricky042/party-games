// The React side of a game's tutorial: its table (the real game screen, with its theme and audio), the layer the guide
// sits in, and its own guide panel. Each kit is a lazy chunk (registry.ts), so a tutorial loads only its own game.

import type { ComponentType, ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import type { GuidePanelProps } from './types'

export type GameHook = ReturnType<typeof useGame>

export interface TutorialTableProps<S> {
  st: S
  game: GameHook
  /** the screen's key: a new one on Start again or a new table */
  round: number
  onSettled: (settled: boolean) => void
  /** the element the guide measures its aims inside */
  setRoot: (el: HTMLDivElement | null) => void
  /** the guide, or null while it waits; the table draws it in a layer above the screen and its sheets */
  guide: ReactNode
}

export interface TutorialKit<S> {
  /** the `game` object the screen reads: the table, you as the host, and the save that goes back to the tutorial */
  fakeGame: (st: S, save: (paths: Record<string, unknown>) => void, exit: () => void) => GameHook
  Table: ComponentType<TutorialTableProps<S>>
  Panel: ComponentType<GuidePanelProps & { st: S }>
  /** the ring round the aim */
  ring: (st: S) => string
  /** the game has host-run timers: the tutorial keeps them frozen (clock.ts) and thaws them for the screen on a 500 ms tick */
  clock?: boolean
}
