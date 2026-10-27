// Duel for Middle-earth's real screens on a local table, set to one of lotrLabScenarios' situations: the screen
// App.tsx would show for its phase, from either seat, with every move working through the engine (nothing reaches
// Firebase). The lab (/#/lotr-lab) and Claude Design's previews render this.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { LotrState } from '../types/lotr'
import { normalizeLotr } from '../utils/lotrLogic'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { LotrLobbyScreen } from './LotrLobbyScreen'
import { LotrGameScreen } from './LotrGameScreen'
import { LOTR_LAB_ME, LOTR_LAB_THEM, lotrSituation, randomStep, seeded } from './lotrLabScenarios'
import { applyPaths } from './labPaths'

type GameHook = ReturnType<typeof useGame>

/** One phone at the table. `seat`: whose phone (Sam is the host). The screen fills its positioned parent. */
/** `auto`: the other seat plays by itself (legal, seeded moves, 2.5 s apart), to watch its beats from this phone. */
export function LotrScreen({ situation, seat = 'you', auto = false, burst = 0 }: { situation: string; seat?: 'you' | 'opponent'; auto?: boolean; burst?: number }) {
  const me = seat === 'you' ? LOTR_LAB_ME : LOTR_LAB_THEM
  const [st, setSt] = useState<LotrState>(() => lotrSituation(situation))
  const game = useMemo(() => ({
    lotrGameState: st, myPlayerId: me, lotrAmHost: me === LOTR_LAB_ME, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeLotr)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [st, me])
  const rng = useRef(seeded(7))
  useEffect(() => {
    if (!auto || st.phase !== 'playing') return
    const theirs = st.steps.length ? st.steps[0].by !== me : st.turn !== me
    if (!theirs) return
    const t = window.setTimeout(() => setSt(s => randomStep(s, rng.current)), 2500)
    return () => clearTimeout(t)
  }, [st, auto, me])
  // `burst`: that many moves land at once, 1.5 s in (both seats, as the engine allows), to see catching up (M41)
  useEffect(() => {
    if (!burst) return
    const t = window.setTimeout(() => setSt(s => { let n = s; for (let k = 0; k < burst && n.phase === 'playing'; k++) n = randomStep(n, rng.current); return n }), 1500)
    return () => clearTimeout(t)
  }, [burst])
  const screen = st.phase === 'lobby' ? <LotrLobbyScreen game={game} /> : <LotrGameScreen key={me} game={game} />
  return <GameThemeProvider flavor={getGame('lotr') ?? null}>{screen}</GameThemeProvider>
}
