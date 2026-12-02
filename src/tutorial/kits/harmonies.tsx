// Harmonies' tutorial kit: the real game screen (the end screen once it's over) in the game's lamp, with its sound, the
// guide in a layer above the sheets, and the design-system guide panel (components/harmonies/GuidePanel.tsx).
import type { HarmoniesState } from '../../types/harmonies'
import { HarmoniesGameScreen } from '../../screens/HarmoniesGameScreen'
import { HarmoniesEndScreen } from '../../screens/HarmoniesEndScreen'
import { HarmoniesAudio } from '../../components/harmonies/HarmoniesAudio'
import { HarmoniesGuidePanel } from '../../components/harmonies/GuidePanel'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { useFrame } from '../../components/lotr/frame'
import { HM_ME } from '../harmonies'
import type { GameHook, TutorialKit } from '../kit'

const kit: TutorialKit<HarmoniesState> = {
  fakeGame: (st, save, exit) => ({
    harmoniesGameState: st, harmoniesMyPlayer: st.players[HM_ME], myPlayerId: HM_ME, harmoniesAmHost: true, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { save(paths) },
    leaveGame: async () => exit(), closeRoom: async () => exit(),
  }) as unknown as GameHook,
  Table: ({ st, game, round, onSettled, setRoot, guide }) => (
    <GameThemeProvider flavor={getGame('harmonies') ?? null}>
      <HarmoniesAudio st={st} me={HM_ME} />
      <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
        {st.phase === 'ended'
          ? <HarmoniesEndScreen key={round} game={game} />
          : <HarmoniesGameScreen key={round} game={game} onSettled={onSettled} />}
        {guide && <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>{guide}</div>}
      </div>
    </GameThemeProvider>
  ),
  Panel: function HarmoniesPanel({ st: _st, ...p }) {
    const F = useFrame()
    return <HarmoniesGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} {...p} />
  },
  ring: () => RING,
}

/** the guide's ring: the Harmonies lamp's accent (the panel and ring sit inside the game's theme) */
const RING = getGame('harmonies')?.lamp.accent ?? '#F3F0E7'

export default kit
