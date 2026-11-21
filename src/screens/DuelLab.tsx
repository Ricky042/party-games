// The 7 Wonders Duel lab at /#/duel-lab: the real screens on a local table, with a panel to pick a moment, play it and
// watch it from either seat (docs/games/duel.md). Nothing reaches Firebase.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { useGame } from '../hooks/useGame'
import { normalizeDuel } from '../utils/duelLogic'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { DuelLobbyScreen } from './DuelLobbyScreen'
import { DuelDraftThenTable } from './DuelDraftScreen'
import { DUEL_LAB_ENTRIES, DUEL_LAB_ME, DUEL_LAB_THEM, duelStep, seeded } from './duelLabScenarios'
import { MotionLabPanel, useLabTable } from './MotionLabPanel'
import { applyPaths } from './labPaths'
import { DuelAudio } from '../components/duel/DuelAudio'
import { DuelSoundPanel } from './DuelSoundPanel'
import { Cinema } from '../components/duel/nile/Cinema'
import type { CinemaKey } from '../components/duel/nile/Cinema'
import { WONDER_KEY } from '../components/duel/nile/ids'

/** `civW:draw` is the civilian scene told as a tied game ("A draw"). */
const CINEMAS: [CinemaKey | 'civW:draw', string][] = [
  ['age1', 'Age I begins (after the draft)'], ['age2', 'Age II begins'], ['age3', 'Age III begins'], ['warW', 'Military victory'], ['warL', 'Military defeat'], ['sciW', 'Science victory'], ['sciL', 'Science defeat'],
  ['civW', 'Civilian victory'], ['civW:draw', 'A draw (tied game)'], ['civL', 'Civilian defeat'], ['pair', 'Science pair'], ['token', 'Progress token chosen'], ['again', 'Another turn'], ['coins2', 'Conquest token: 2 coins'],
  ['coins5', 'Conquest token: 5 coins'], ['eighth', 'Eighth Wonder lost'], ...Object.keys(WONDER_KEY).map((id): [CinemaKey, string] => [`wonder:${id}`, id]),
]
/** The cinematics list in the lab's panel: pick one and watch it over the screen. */
function CinemaList() {
  const [k, setK] = useState<CinemaKey | 'civW:draw' | null>(null)
  return (
    <div style={{ padding: '6px 0' }}>
      <select data-sfx-ignore="" value={k ?? ''} onChange={e => setK((e.target.value || null) as CinemaKey | 'civW:draw' | null)} style={{ width: '100%' }}>
        <option value="">Cinematics…</option>
        {CINEMAS.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
      {k && <Cinema fixed key={k} cinema={k === 'civW:draw' ? 'civW' : k} text={{ you: 'Sam', them: 'Priya', winner: 74, loser: 68, ...(k === 'civW:draw' ? { draw: 71 } : {}) }} onDone={() => setK(null)} />}
    </div>
  )
}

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
    const t = window.setTimeout(() => setSt(duelStep(stRef.current, rng.current)), pending ? (pending.kind === 'progress' ? 6500 : 1100) : 2500)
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
      <DuelAudio />
      {st.phase === 'lobby' ? <DuelLobbyScreen game={game} />
        : <DuelDraftThenTable key={key} game={game} />}
      <DuelSoundPanel round={round} />
      <MotionLabPanel title="7 Wonders Duel motion lab" lab={lab} entries={DUEL_LAB_ENTRIES} seats={SEATS} me={me} onSeat={setMe} auto={auto} onAuto={setAuto} guide={guide} notes={<>{notes}<CinemaList /></>} />
    </GameThemeProvider>
  )
}

export default function DuelLab() {
  return <DuelMotionLab />
}
