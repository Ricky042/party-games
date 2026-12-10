// The DC Deck-Building Game's real screens on a local table, set to one of the motion lab's situations
// (dcLabScenarios.ts, dcJldLabScenarios.ts) as built, before its timed steps, or to the lobby: the screen App.tsx
// would show for its phase, from the situation's seat, with every move working through the engine (nothing reaches
// Firebase). Claude Design's previews render this, so design sees the game exactly as it is.
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { DcState } from '../types/dc'
import { buildDcPlayer, buildInitialDcState, normalizeDc } from '../utils/dcLogic'
import { GameThemeProvider } from '../design/theme'
import { DcAudio } from '../components/dc/DcAudio'
import { dcBed, dcFlavour } from '../audio/derive/dcCues'
import { getGame } from '../design/games'
import { DcLobbyScreen } from './DcLobbyScreen'
import { DcGameScreen } from './DcGameScreen'
import { DcEndScreen } from './DcEndScreen'
import { DcLiveWatchView } from './watch/DcLiveWatch'
import { LAB_SEATS, SCENARIOS } from './dcLabScenarios'
import { JLD_SCENARIOS } from './dcJldLabScenarios'
import { applyPaths } from './labPaths'

type GameHook = ReturnType<typeof useGame>

/** The lobby: the lab's four seats, the host's set chosen as the lobby's set picker writes it. */
export function dcLobby(set: 'base' | 'jld'): DcState {
  const st = buildInitialDcState('K7QM2X', LAB_SEATS[0].id, LAB_SEATS[0].name)
  st.createdAt = 0 // the room's clock, so a situation is the same every time it's built
  for (const s of LAB_SEATS.slice(1)) {
    st.players[s.id] = buildDcPlayer(s.id, s.name, false, st.seatOrder.length)
    st.seatOrder.push(s.id)
  }
  return set === 'jld' ? { ...st, set: 'jld' } : st
}

const ALL = [...SCENARIOS, ...JLD_SCENARIOS]
/** Every situation: the two lobbies, then the motion lab's (base set, then Justice League Dark). */
export const DC_SITUATIONS = [
  { id: 'lobby', title: 'Lobby (base set)', note: 'Four at the table, the host on the base set.' },
  { id: 'lobbyJld', title: 'Lobby (Justice League Dark)', note: 'The same table with Justice League Dark chosen.' },
  ...ALL.map(s => ({ id: s.id, title: s.title, note: s.note })),
]

/** One phone at the table, in a situation. The screen fills its positioned parent. */
export function DcScreen({ situation }: { situation: string }) {
  const sc = ALL.find(s => s.id === situation)
  const me = sc?.me ?? LAB_SEATS[0].id
  const [st, setSt] = useState<DcState>(() => (situation === 'lobbyJld' ? dcLobby('jld') : sc ? sc.build() : dcLobby('base')))
  const game = useMemo(() => ({
    dcGameState: st, myPlayerId: me, dcAmHost: me === LAB_SEATS[0].id, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { setSt(s => applyPaths(s, paths, normalizeDc)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [st, me])
  const screen = sc?.watching ? <DcLiveWatchView gs={st} onLeave={() => {}} />
    : st.phase === 'lobby' ? <DcLobbyScreen game={game} />
    : st.phase === 'playing' ? <DcGameScreen key={me} game={game} lab={{ view: sc?.view, monitor: false }} />
    : <DcEndScreen key={me} game={game} />
  return <GameThemeProvider flavor={getGame('dc') ?? null}><DcAudio bed={dcBed(st)} flavour={dcFlavour(st)} />{screen}</GameThemeProvider>
}
