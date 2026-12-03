// Clocktower's real screens on a local table, set to one of botcLabScenarios' situations: the screen App.tsx would
// show for its phase, lit the way App.tsx lights it, from Sam's phone, with every move working through the engine
// (nothing reaches Firebase). Claude Design's previews render this, so design sees the game exactly as it is.
import { useMemo, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { GameState } from '../types/game'
import { GameThemeProvider } from '../design/theme'
import type { ThemeSkyPhase } from '../design/theme'
import { flavorForBotc } from '../design/games'
import { LobbyScreen } from './LobbyScreen'
import { RoleRevealScreen } from './RoleRevealScreen'
import { NightScreen } from './NightScreen'
import { DayScreen } from './DayScreen'
import { WinScreen } from './WinScreen'
import { BOTC_LAB_ME, applyBotc, botcSituation } from './botcLabScenarios'

type GameHook = ReturnType<typeof useGame>

export type BotcSituationId = 'lobby' | 'lobbyBmr' | 'reveal' | 'nightChoice' | 'dawnInfo' | 'evilTeam' | 'day' | 'demonNight'
  | 'endGood' | 'endEvil' | 'bmrNight' | 'bmrDay'

/** The lamp and sky for a phase, as App.tsx's theme for a Clocktower room (no execution moment). */
export function themeFor(gs: GameState): { lightsDown: boolean; skyPhase: ThemeSkyPhase } {
  const isNight = gs.phase === 'night' || gs.phase === 'firstNight'
  const skyPhase: ThemeSkyPhase = gs.phase === 'day' ? 'day'
    : isNight ? (gs.nightResolved ? 'dawn' : 'night')
    : gs.phase === 'ended' ? (gs.winner === 'good' ? 'resultGood' : 'resultEvil')
    : gs.phase === 'roleReveal' ? 'reveal' : 'lobby'
  return { lightsDown: isNight && !gs.nightResolved, skyPhase }
}

/** Sam's phone at the table (Sam hosts). The screen fills its positioned parent. */
export function ClocktowerScreen({ situation }: { situation: BotcSituationId }) {
  const [gs, setGs] = useState<GameState>(() => botcSituation(situation))
  const game = useMemo(() => ({
    gameState: gs, myPlayerId: BOTC_LAB_ME, myPlayer: gs.players[BOTC_LAB_ME] ?? null, amHost: !!gs.players[BOTC_LAB_ME]?.isHost,
    // the end screen saves the game to the stats unless it's a solo test game: a local table never does
    roomCode: gs.roomCode, isSoloMode: gs.phase === 'ended',
    setGame: async (next: GameState) => { setGs(next) },
    updateGame: async (updates: Partial<GameState>) => { setGs(s => applyBotc(s, updates)) },
    leaveGame: async () => {}, closeRoom: async () => {},
  }) as unknown as GameHook, [gs])
  const screen = gs.phase === 'lobby' ? <LobbyScreen game={game} />
    : gs.phase === 'roleReveal' ? <RoleRevealScreen key={BOTC_LAB_ME} game={game} />
    : gs.phase === 'firstNight' || gs.phase === 'night' ? <NightScreen game={game} />
    : gs.phase === 'day' ? <DayScreen game={game} />
    : <WinScreen game={game} />
  const { lightsDown, skyPhase } = themeFor(gs)
  return <GameThemeProvider flavor={flavorForBotc(gs.script)} lightsDown={lightsDown} skyPhase={skyPhase}>{screen}</GameThemeProvider>
}
