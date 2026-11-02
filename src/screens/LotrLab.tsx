// The Duel for Middle-earth lab at /#/lotr-lab: the real screen on a local table, with a panel to pick a moment, play it
// and watch it from either seat. /#/lotr-lab?s=<situation>&seat=you|opponent shows one situation with no panel, for the
// browser checks against design's frames (docs/games/lotr.md).
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { normalizeLotr } from '../utils/lotrLogic'
import { setSpeed } from '../components/lotr/motion'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { LotrLobbyScreen } from './LotrLobbyScreen'
import { LotrGameScreen } from './LotrGameScreen'
import { LotrScreen } from './LotrSituationScreen'
import { LOTR_LAB_ENTRIES, LOTR_LAB_ME, LOTR_LAB_THEM, randomStep, seeded } from './lotrLabScenarios'
import { MotionLabPanel, useLabTable } from './MotionLabPanel'
import { applyPaths } from './labPaths'

type GameHook = ReturnType<typeof useGame>

const SEATS = [{ id: LOTR_LAB_ME, name: 'Sam' }, { id: LOTR_LAB_THEM, name: 'Priya' }]

export function LotrMotionLab({ initial, seat, guide, notes }: { initial?: string; seat?: 'them'; guide?: ReactNode; notes?: ReactNode } = {}) {
  const lab = useLabTable(LOTR_LAB_ENTRIES, initial)
  const { st, setSt, stRef, round } = lab
  const [me, setMe] = useState(seat === 'them' ? LOTR_LAB_THEM : LOTR_LAB_ME)
  const [auto, setAuto] = useState(false)
  const [slow, setSlow] = useState(false)
  const rng = useRef(seeded(7))
  // the screen resets the speed when it unmounts, so this follows every new screen too
  useEffect(() => { setSpeed(slow ? 0.5 : 1) }, [slow, round, me])
  useEffect(() => {
    if (st.phase !== 'playing') return
    const step = st.steps[0]
    if (step ? step.by === me : !auto || st.turn === me) return
    // Alliance tokens: time for the popup to play out and the window to be seen while they choose
    const t = window.setTimeout(() => setSt(randomStep(stRef.current, rng.current)), step?.kind === 'tokens' ? 7000 : step ? 1100 : 2500)
    return () => clearTimeout(t)
  }, [st, me, auto]) // eslint-disable-line react-hooks/exhaustive-deps
  const game = useMemo(() => ({
    lotrGameState: st, myPlayerId: me, lotrAmHost: me === LOTR_LAB_ME, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeLotr)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [st, me, setSt])
  return (
    <GameThemeProvider flavor={getGame('lotr') ?? null}>
      {st.phase === 'lobby' ? <LotrLobbyScreen game={game} /> : <LotrGameScreen key={`${round}-${me}`} game={game} />}
      <MotionLabPanel title="Middle-earth motion lab" lab={lab} entries={LOTR_LAB_ENTRIES} seats={SEATS} me={me} onSeat={setMe} auto={auto} onAuto={setAuto} guide={guide} notes={notes}
        extra={<label><input type="checkbox" checked={slow} onChange={e => setSlow(e.target.checked)} /> Half speed</label>} />
    </GameThemeProvider>
  )
}

export default function LotrLab() {
  const q = new URLSearchParams(window.location.hash.split('?')[1] ?? '')
  const s = q.get('s')
  if (!s) return <LotrMotionLab />
  const seat = q.get('seat') === 'opponent' ? 'opponent' : 'you'
  return <LotrScreen key={`${s}-${seat}`} situation={s} seat={seat} auto={q.get('auto') === '1'} burst={Number(q.get('burst') ?? 0)} />
}
