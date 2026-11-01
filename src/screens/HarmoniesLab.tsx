// The Harmonies motion lab at /#/harmonies-lab: the real screens on a local table, with a panel to pick a moment, play it
// and watch it from either seat (docs/games/harmonies.md). Nothing reaches Firebase.
import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { normalizeHarmonies, pickSpirit } from '../utils/harmoniesLogic'
import { botStep } from '../utils/harmoniesBot'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { HarmoniesLobbyScreen } from './HarmoniesLobbyScreen'
import { HarmoniesGameScreen } from './HarmoniesGameScreen'
import { HarmoniesEndScreen } from './HarmoniesEndScreen'
import { HARMONIES_LAB_ENTRIES, HARMONIES_LAB_ME, HARMONIES_LAB_THEM } from './harmoniesLabScenarios'
import { MotionLabPanel, useLabTable } from './MotionLabPanel'
import { applyPaths } from './labPaths'

type GameHook = ReturnType<typeof useGame>

const SEATS = [{ id: HARMONIES_LAB_ME, name: 'Sam' }, { id: HARMONIES_LAB_THEM, name: 'Priya' }]

export function HarmoniesMotionLab({ initial, seat, guide, notes }: { initial?: string; seat?: 'them'; guide?: ReactNode; notes?: ReactNode } = {}) {
  const lab = useLabTable(HARMONIES_LAB_ENTRIES, initial)
  const { st, setSt, stRef, round } = lab
  const [me, setMe] = useState(seat === 'them' ? HARMONIES_LAB_THEM : HARMONIES_LAB_ME)
  const [auto, setAuto] = useState(false)
  // the other seat keeps its own Nature's Spirit at once, and plays on when asked; Dela, a bot, is played by Sam's phone
  useEffect(() => {
    if (st.phase === 'spirits') {
      const other = st.seatOrder.find(id => id !== me && st.players[id].spiritChoice)
      if (!other) return
      const t = window.setTimeout(() => {
        const now = stRef.current
        const pair = now.players[other]?.spiritChoice
        const next = pair ? pickSpirit(now, other, pair[0]) : null
        if (next) setSt(next)
      }, 900)
      return () => clearTimeout(t)
    }
    if (st.phase !== 'playing' && st.phase !== 'lastRound') return
    if (!auto || st.turn === me || (st.players[st.turn]?.bot && me === HARMONIES_LAB_ME)) return
    const t = window.setTimeout(() => {
      const next = botStep(stRef.current)
      if (next) setSt(next)
    }, 800)
    return () => clearTimeout(t)
  }, [st, me, auto]) // eslint-disable-line react-hooks/exhaustive-deps
  const game = useMemo(() => ({
    harmoniesGameState: st, myPlayerId: me, harmoniesAmHost: me === HARMONIES_LAB_ME, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeHarmonies)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [st, me, setSt])
  const key = `${round}-${me}`
  return (
    <GameThemeProvider flavor={getGame('harmonies') ?? null}>
      {st.phase === 'lobby' ? <HarmoniesLobbyScreen game={game} />
        : st.phase === 'ended' ? <HarmoniesEndScreen key={key} game={game} />
        : <HarmoniesGameScreen key={key} game={game} />}
      <MotionLabPanel title="Harmonies motion lab" lab={lab} entries={HARMONIES_LAB_ENTRIES} seats={SEATS} me={me} onSeat={setMe} auto={auto} onAuto={setAuto} guide={guide} notes={notes} />
    </GameThemeProvider>
  )
}

export default function HarmoniesLab() {
  return <HarmoniesMotionLab />
}
