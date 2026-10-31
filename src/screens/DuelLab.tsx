// The 7 Wonders Duel lab at /#/duel-lab: the real screens on a local table, with a panel to pick a moment, play it and
// watch it from either seat (docs/games/duel.md). Nothing reaches Firebase.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { normalizeDuel } from '../utils/duelLogic'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { DuelLobbyScreen } from './DuelLobbyScreen'
import { DuelDraftScreen } from './DuelDraftScreen'
import { DuelGameScreen } from './DuelGameScreen'
import { DuelEndScreen } from './DuelEndScreen'
import { DUEL_LAB_ENTRIES, DUEL_LAB_ME, DUEL_LAB_THEM, duelStep, seeded } from './duelLabScenarios'
import { MotionLabPanel, useLabTable } from './MotionLabPanel'
import { applyPaths } from './labPaths'

type GameHook = ReturnType<typeof useGame>

const SEATS = [{ id: DUEL_LAB_ME, name: 'Sam' }, { id: DUEL_LAB_THEM, name: 'Priya' }]

export function DuelMotionLab({ initial, seat, guide, notes }: { initial?: string; seat?: 'them'; guide?: ReactNode; notes?: ReactNode } = {}) {
  const lab = useLabTable(DUEL_LAB_ENTRIES, initial)
  const { st, setSt, stRef, round } = lab
  const [me, setMe] = useState(seat === 'them' ? DUEL_LAB_THEM : DUEL_LAB_ME)
  const [auto, setAuto] = useState(false)
  const rng = useRef(seeded(7))
  useEffect(() => {
    if (st.phase !== 'playing' && st.phase !== 'draft') return
    const pending = st.pending
    const mover = st.phase === 'draft' ? st.draft?.picker : st.turn
    if (pending ? pending.for === me : !auto || mover === me) return
    const t = window.setTimeout(() => setSt(duelStep(stRef.current, rng.current)), pending ? 1100 : 2500)
    return () => clearTimeout(t)
  }, [st, me, auto]) // eslint-disable-line react-hooks/exhaustive-deps
  const game = useMemo(() => ({
    duelGameState: st, myPlayerId: me, duelAmHost: me === DUEL_LAB_ME,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeDuel)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [st, me, setSt])
  const key = `${round}-${me}`
  return (
    <GameThemeProvider flavor={getGame('duel') ?? null}>
      {st.phase === 'lobby' ? <DuelLobbyScreen game={game} />
        : st.phase === 'draft' ? <DuelDraftScreen key={key} game={game} />
        : st.phase === 'playing' ? <DuelGameScreen key={key} game={game} />
        : <DuelEndScreen key={key} game={game} />}
      <MotionLabPanel title="7 Wonders Duel motion lab" lab={lab} entries={DUEL_LAB_ENTRIES} seats={SEATS} me={me} onSeat={setMe} auto={auto} onAuto={setAuto} guide={guide} notes={notes} />
    </GameThemeProvider>
  )
}

export default function DuelLab() {
  return <DuelMotionLab />
}
