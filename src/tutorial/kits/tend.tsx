// Tend's tutorial kit: the real Valley Road screen in Tend's own theme, with tap sounds (no music), the guide in a layer
// above the stage and its sheets, and the Valley Road guide panel (components/tend/valley/GuidePanel.tsx).
import type { TendState } from '../../types/tend'
import { TendGameScreen } from '../../screens/TendGameScreen'
import { TendAudio } from '../../components/tend/TendAudio'
import { TendGuidePanel } from '../../components/tend/valley/GuidePanel'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { useFrame } from '../../components/lotr/frame'
import { tendPatch } from '../../utils/tend/tendLogic'
import { TEND_ME } from '../tend'
import type { GameHook, TutorialKit } from '../kit'

const kit: TutorialKit<TendState> = {
  fakeGame: (st, save, exit) => ({
    tendGameState: st, tendMyPlayer: st.players[TEND_ME], myPlayerId: TEND_ME, tendAmHost: true,
    // solo, so the first-game tips stay out of the lesson
    isSoloMode: true,
    tendMove: async (m: (s: TendState) => TendState | null) => { const n = m(st); if (!n) return false; save(tendPatch(st, n)); return true },
    updateRoomPaths: async (paths: Record<string, unknown>) => { save(paths) },
    leaveGame: async () => exit(), closeRoom: async () => exit(),
  }) as unknown as GameHook,
  Table: ({ st, game, round, onSettled, setRoot, guide }) => (
    <GameThemeProvider flavor={getGame('tend') ?? null}>
      <TendAudio music={false} round={st.table?.round ?? 1} ended={st.phase === 'ended'} />
      <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
        <TendGameScreen key={round} game={game} onSettled={onSettled} />
        {guide && <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>{guide}</div>}
      </div>
    </GameThemeProvider>
  ),
  Panel: function TendPanel({ st: _st, ...p }) {
    const F = useFrame()
    return <TendGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} {...p} />
  },
  ring: () => RING,
}

/** the guide's ring: Valley Road's gold */
const RING = '#FFE27A'

export default kit
