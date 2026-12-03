// Heat's tutorial kit: the real race screen (Autumn Touge) with the room's sound, the guide in a layer above its sheets, and
// Heat's own guide panel (screens/heat/GuidePanel.tsx). The fake `game` writes a move as the same patch the live room would.
import type { HeatState } from '../../types/heat'
import { HeatGameScreen } from '../../screens/HeatGameScreen'
import { HeatRoomAudio } from '../../screens/heat/HeatAudio'
import { HeatGuidePanel } from '../../screens/heat/GuidePanel'
import { BRASS_LIT } from '../../screens/heat/u/theme'
import { heatPatch } from '../../utils/heat/heatLogic'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { useFrame } from '../../components/lotr/frame'
import { HEAT_ME } from '../heat'
import type { GameHook, TutorialKit } from '../kit'

/** the newest table, so a move the screen makes late is worked out on it and not on the render it was built in */
let latest: HeatState | null = null

const kit: TutorialKit<HeatState> = {
  fakeGame: (st, save, exit) => {
    latest = st
    return {
      heatGameState: st, heatMyPlayer: st.players[HEAT_ME], myPlayerId: HEAT_ME, heatAmHost: true, isSoloMode: false,
      heatMove: async (fn: (s: HeatState) => HeatState | null) => {
        const prev = latest ?? st
        const n = fn(prev)
        if (!n) return false
        save(heatPatch(prev, n))
        return true
      },
      leaveGame: async () => exit(), closeRoom: async () => exit(),
    } as unknown as GameHook
  },
  Table: ({ st, game, round, onSettled, setRoot, guide }) => {
    // no start lights in a tutorial: its first screen is a plan, not a grid
    try { sessionStorage.setItem(`heat_lights_${st.roomCode}`, 'seen') } catch { /* private window */ }
    return (
      <GameThemeProvider flavor={getGame('heat') ?? null}>
        <HeatRoomAudio st={st} isHostOrSolo />
        <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
          <HeatGameScreen key={round} game={game} onSettled={onSettled} />
          {guide && <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>{guide}</div>}
        </div>
      </GameThemeProvider>
    )
  },
  Panel: function HeatPanel(p) {
    const F = useFrame()
    return <HeatGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} {...p} />
  },
  ring: () => BRASS_LIT,
}

export default kit
