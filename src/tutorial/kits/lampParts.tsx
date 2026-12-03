// Shared parts of the lamp games' tutorial kits (Fake Artist, Spyfall, Skull, Two Rooms, What On Earth): the table's
// root and guide layer, the guide panel (the Harmonies design-system panel is lamp-generic), the ring, and the fake `game`.
import type { ReactNode } from 'react'
import { HarmoniesGuidePanel } from '../../components/harmonies/GuidePanel'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { useFrame } from '../../components/lotr/frame'
import type { GuidePanelProps } from '../types'
import type { GameHook } from '../kit'

/** The game's lamp, the root the guide measures in, the screen (children) and the guide layer above its sheets. */
export function LampTable({ gameId, setRoot, guide, children }: {
  gameId: string
  setRoot: (el: HTMLDivElement | null) => void
  guide: ReactNode
  children: ReactNode
}) {
  return (
    <GameThemeProvider flavor={getGame(gameId) ?? null}>
      <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
        {children}
        {guide && <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>{guide}</div>}
      </div>
    </GameThemeProvider>
  )
}

/** The guide panel in the game's lamp. Use as the kit's `Panel`: `Panel: ({ st: _st, ...p }) => <LampPanel {...p} />`. */
export function LampPanel(p: GuidePanelProps) {
  const F = useFrame()
  return <HarmoniesGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} {...p} />
}

/** the guide's ring: the game's lamp accent */
export const lampRing = (gameId: string): string => getGame(gameId)?.lamp.accent ?? '#F3F0E7'

export type LampPrefix = 'fa' | 'spyfall' | 'skull' | 'trb' | 'woe'

/** The `game` a lamp screen reads, with you (`me`) as host. `save` takes the nested partial the screen passes to
 *  updateRoom (the kit flattens it: `u => save(flattenForFirebase(u))`). */
export function lampFakeGame<S extends { players: Record<string, unknown>; roomCode?: string }>(
  prefix: LampPrefix, st: S, me: string, save: (u: Record<string, unknown>) => void, exit: () => void,
): GameHook {
  const g: Record<string, unknown> = {
    [`${prefix}GameState`]: st, [`${prefix}AmHost`]: true,
    myPlayerId: me, roomCode: st.roomCode ?? 'K7QM2X', isSoloMode: false,
    updateRoom: async (u: Record<string, unknown>) => { save(u) },
    leaveGame: async () => exit(), closeRoom: async () => exit(),
  }
  // Spyfall's screen reads no own-player object (as LampSituationScreen)
  if (prefix !== 'spyfall') g[`${prefix}MyPlayer`] = st.players[me]
  return g as unknown as GameHook
}
