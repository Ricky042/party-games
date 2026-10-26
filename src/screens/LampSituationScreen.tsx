// The lamp games' real play screens (Fake Artist, Spyfall, Skull, Two Rooms, What On Earth) on a local table, set to
// one of lampLabScenarios' situations: the screen App.tsx would show for the game and phase, from Sam's phone (he
// hosts), with every move working through the engine (nothing reaches Firebase). Claude Design's previews render
// this, so design sees each game exactly as it is.
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { FAGameState } from '../types/fakeArtist'
import { normalizeFAGame, normalizeSkullGame, normalizeSpyfallGame, normalizeTRBGame, normalizeWOEGame } from '../hooks/normalize'
import { GameThemeProvider } from '../design/theme'
import { getGame } from '../design/games'
import { FakeArtistDrawScreen } from './FakeArtistDrawScreen'
import { FakeArtistRevealScreen } from './FakeArtistRevealScreen'
import { SpyfallPlayScreen } from './SpyfallPlayScreen'
import { SkullGameScreen } from './SkullGameScreen'
import { TwoRoomsPlayScreen } from './TwoRoomsPlayScreen'
import { WhatOnEarthPlayScreen } from './WhatOnEarthPlayScreen'
import { LAMP_LAB_ME, LAMP_SITUATIONS, applyRoom } from './lampLabScenarios'

type GameHook = ReturnType<typeof useGame>
type Room = { players: Record<string, unknown>; roomCode: string }

const NORMALIZE = {
  fakeArtist: normalizeFAGame, spyfall: normalizeSpyfallGame, skull: normalizeSkullGame, twoRooms: normalizeTRBGame, whatOnEarth: normalizeWOEGame,
} as Record<string, (raw: unknown) => unknown>

export type LampSituationId = 'faWord' | 'faFake' | 'faDrawing' | 'faGuess' | 'faVote' | 'spyLocation' | 'spySpy' | 'spyVote' | 'spyResult'
  | 'skullPlacing' | 'trbPlaying' | 'trbRound2' | 'woeFfa' | 'woeLater' | 'woeTeams'

/** Sam's phone at the table. The screen fills its positioned parent. */
export function LampGameScreen({ situation }: { situation: LampSituationId }) {
  const sc = LAMP_SITUATIONS.find(s => s.id === situation)!
  const [st, setSt] = useState<Room>(() => sc.build() as Room)
  const me = LAMP_LAB_ME
  const game = useMemo(() => {
    const mine = st.players[me] ?? null
    const updateRoom = async (u: Record<string, unknown>) => { setSt(s => applyRoom(s, u, NORMALIZE[sc.game]) as Room) }
    const common = { myPlayerId: me, roomCode: st.roomCode, isSoloMode: false, updateRoom, leaveGame: async () => {}, closeRoom: async () => {} }
    const byGame = {
      fakeArtist: { faGameState: st, faMyPlayer: mine, faAmHost: true },
      spyfall: { spyfallGameState: st, spyfallAmHost: true },
      skull: { skullGameState: st, skullMyPlayer: mine, skullAmHost: true },
      twoRooms: { trbGameState: st, trbMyPlayer: mine, trbAmHost: true },
      whatOnEarth: { woeGameState: st, woeMyPlayer: mine, woeAmHost: true },
    }[sc.game]
    return { ...common, ...byGame } as unknown as GameHook
  }, [st, sc.game, me])
  let screen: React.ReactNode
  if (sc.game === 'fakeArtist') {
    const phase = (st as unknown as FAGameState).phase
    screen = phase === 'wordReveal' || phase === 'drawing' ? <FakeArtistDrawScreen game={game} /> : <FakeArtistRevealScreen game={game} />
  } else if (sc.game === 'spyfall') {
    screen = <SpyfallPlayScreen key={me} game={game} />
  } else if (sc.game === 'skull') {
    screen = <SkullGameScreen game={game} />
  } else if (sc.game === 'twoRooms') {
    screen = <TwoRoomsPlayScreen key={me} game={game} />
  } else {
    screen = <WhatOnEarthPlayScreen game={game} />
  }
  return <GameThemeProvider flavor={getGame(sc.game) ?? null}>{screen}</GameThemeProvider>
}

// One part per game, so each sits in its own group in Claude Design.
export const FakeArtistScreen = ({ situation }: { situation: 'faWord' | 'faFake' | 'faDrawing' | 'faGuess' | 'faVote' }) => <LampGameScreen situation={situation} />
export const SpyfallScreen = ({ situation }: { situation: 'spyLocation' | 'spySpy' | 'spyVote' | 'spyResult' }) => <LampGameScreen situation={situation} />
export const SkullScreen = ({ situation }: { situation: 'skullPlacing' }) => <LampGameScreen situation={situation} />
export const TwoRoomsScreen = ({ situation }: { situation: 'trbPlaying' | 'trbRound2' }) => <LampGameScreen situation={situation} />
export const WhatOnEarthScreen = ({ situation }: { situation: 'woeFfa' | 'woeLater' | 'woeTeams' }) => <LampGameScreen situation={situation} />
