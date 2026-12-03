// Clocktower's tutorial kit (Trouble Brewing, Bad Moon Rising, Prey): the screen App.tsx would show for the table's phase,
// lit the way App.tsx lights it, from Sam's phone with Sam hosting; the clock stands still (kit.clock); the guide in a
// layer above the sheets; and the guide panel of components/botc/GuidePanel.tsx (its look follows the script's lamp).
import { useEffect, useRef } from 'react'
import type { GameState } from '../../types/game'
import { RoleRevealScreen } from '../../screens/RoleRevealScreen'
import { NightScreen } from '../../screens/NightScreen'
import { DayScreen } from '../../screens/DayScreen'
import { WinScreen } from '../../screens/WinScreen'
import { themeFor } from '../../screens/BotcSituationScreen'
import { BotcGuidePanel } from '../../components/botc/GuidePanel'
import { GameThemeProvider } from '../../design/theme'
import { flavorForBotc, getGame } from '../../design/games'
import { useFrame } from '../../components/lotr/frame'
import { flattenForFirebase } from '../../utils/firebasePaths'
import { ME } from '../botcCore'
import type { GameHook, TutorialKit } from '../kit'

/** The dawn's words and the day's tokens arrive with a little motion: the guide waits for it to finish. */
function Settled({ sig, onSettled }: { sig: string; onSettled: (s: boolean) => void }) {
  const cb = useRef(onSettled)
  useEffect(() => { cb.current = onSettled })
  useEffect(() => {
    cb.current(false)
    const t = setTimeout(() => cb.current(true), 500)
    return () => clearTimeout(t)
  }, [sig])
  return null
}

const sigOf = (st: GameState) => [st.phase, st.nightResolved ? 'd' : 'n', st.dayNumber, Object.keys(st.nominations ?? {}).length, Object.values(st.nominations ?? {}).filter(n => n.complete).length].join(':')

const kit: TutorialKit<GameState> = {
  clock: true,
  fakeGame: (st, save, exit) => ({
    gameState: st, myPlayerId: ME, myPlayer: st.players[ME] ?? null, amHost: true, roomCode: st.roomCode,
    // the end screen saves to the stats unless it's a solo test game: a tutorial never does
    isSoloMode: st.phase === 'ended',
    updateGame: async (u: Partial<GameState>) => { save(flattenForFirebase(u as Record<string, unknown>)) },
    leaveGame: async () => exit(), closeRoom: async () => exit(),
  }) as unknown as GameHook,
  Table: ({ st, game, round, onSettled, setRoot, guide }) => {
    const { lightsDown, skyPhase } = themeFor(st)
    const screen = st.phase === 'roleReveal' ? <RoleRevealScreen key={`${round}-${ME}`} game={game} />
      : st.phase === 'firstNight' || st.phase === 'night' ? <NightScreen key={round} game={game} />
      : st.phase === 'day' ? <DayScreen key={round} game={game} />
      : <WinScreen key={round} game={game} />
    return (
      <GameThemeProvider flavor={flavorForBotc(st.script)} lightsDown={lightsDown} skyPhase={skyPhase}>
        <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
          <Settled sig={sigOf(st)} onSettled={onSettled} />
          {screen}
          {guide && <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>{guide}</div>}
        </div>
      </GameThemeProvider>
    )
  },
  Panel: function BotcPanel({ st: _st, ...p }) {
    const F = useFrame()
    return <BotcGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} {...p} />
  },
  ring: st => flavorForBotc(st.script)?.lamp.accent ?? getGame('botc')?.lamp.accent ?? '#F3F0E7',
}

export default kit
