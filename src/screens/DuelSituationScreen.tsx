// 7 Wonders Duel's real screens on a local table, set to one of duelLabScenarios' situations: the screen App.tsx
// would show for its phase, from either seat, with every move working through the engine (nothing reaches
// Firebase). Claude Design's previews render this, so design sees the game exactly as it is.
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { DuelState } from '../types/duel'
import { normalizeDuel } from '../utils/duelLogic'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { DuelLobbyScreen } from './DuelLobbyScreen'
import { DuelDraftScreen } from './DuelDraftScreen'
import { DuelGameScreen } from './DuelGameScreen'
import { DuelEndScreen } from './DuelEndScreen'
import { DUEL_LAB_ME, DUEL_LAB_THEM, duelSituation } from './duelLabScenarios'
import { applyPaths } from './labPaths'

type GameHook = ReturnType<typeof useGame>

export type DuelSituationId = 'lobby' | 'draft' | 'ageI' | 'ageII' | 'ageIII' | 'progress' | 'endCivilian' | 'endMilitary' | 'endScience'

/** One phone at the table. `seat`: whose phone (Sam is the host). The screen fills its positioned parent. */
export function DuelScreen({ situation, seat = 'you' }: { situation: DuelSituationId; seat?: 'you' | 'opponent' }) {
  const me = seat === 'you' ? DUEL_LAB_ME : DUEL_LAB_THEM
  const [st, setSt] = useState<DuelState>(() => duelSituation(situation))
  const game = useMemo(() => ({
    duelGameState: st, myPlayerId: me, duelAmHost: me === DUEL_LAB_ME,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeDuel)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [st, me])
  const screen = st.phase === 'lobby' ? <DuelLobbyScreen game={game} />
    : st.phase === 'draft' ? <DuelDraftScreen key={me} game={game} />
    : st.phase === 'playing' ? <DuelGameScreen key={me} game={game} />
    : <DuelEndScreen key={me} game={game} />
  return <GameThemeProvider flavor={getGame('duel') ?? null}>{screen}</GameThemeProvider>
}
