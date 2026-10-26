// Harmonies' real screens on a local table, set to one of harmoniesLabScenarios' situations: the screen App.tsx
// would show for its phase, from Sam's phone (he hosts, so his phone runs the bot), with every move working through
// the engine (nothing reaches Firebase). Claude Design's previews render this, so design sees the game as it is.
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HarmoniesState } from '../types/harmonies'
import { normalizeHarmonies } from '../utils/harmoniesLogic'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { HarmoniesLobbyScreen } from './HarmoniesLobbyScreen'
import { HarmoniesGameScreen } from './HarmoniesGameScreen'
import { HarmoniesEndScreen } from './HarmoniesEndScreen'
import { HARMONIES_LAB_ME, harmoniesSituation } from './harmoniesLabScenarios'
import { applyPaths } from './labPaths'

type GameHook = ReturnType<typeof useGame>

export type HarmoniesSituationId = 'lobby' | 'spirits' | 'firstTurn' | 'placing' | 'animals' | 'watching' | 'sideB' | 'lastRound' | 'ended'

/** Sam's phone at the table. The screen fills its positioned parent. */
export function HarmoniesScreen({ situation }: { situation: HarmoniesSituationId }) {
  const [st, setSt] = useState<HarmoniesState>(() => harmoniesSituation(situation))
  const game = useMemo(() => ({
    harmoniesGameState: st, myPlayerId: HARMONIES_LAB_ME, harmoniesAmHost: true, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeHarmonies)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [st])
  const screen = st.phase === 'lobby' ? <HarmoniesLobbyScreen game={game} />
    : st.phase === 'ended' ? <HarmoniesEndScreen key={HARMONIES_LAB_ME} game={game} />
    : <HarmoniesGameScreen key={HARMONIES_LAB_ME} game={game} />
  return <GameThemeProvider flavor={getGame('harmonies') ?? null}>{screen}</GameThemeProvider>
}
