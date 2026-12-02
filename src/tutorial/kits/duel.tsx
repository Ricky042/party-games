// 7 Wonders Duel's tutorial kit: the real table (the end screen once it's over) with its sound, the guide in a layer
// above the table's sheets and cinematics, and the Nile guide panel (components/duel/nile/GuidePanel.tsx).
import type { DuelState } from '../../types/duel'
import { DuelGameScreen } from '../../screens/DuelGameScreen'
import { DuelEndScreen } from '../../screens/DuelEndScreen'
import { DuelAudio } from '../../components/duel/DuelAudio'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { useFrame } from '../../components/lotr/frame'
import { DuelGuidePanel } from '../../components/duel/nile/GuidePanel'
import { DUEL_ME } from '../duel'
import type { GameHook, TutorialKit } from '../kit'

const kit: TutorialKit<DuelState> = {
  fakeGame: (st, save, exit) => ({
    duelGameState: st, myPlayerId: DUEL_ME, duelAmHost: true, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { save(paths) },
    leaveGame: async () => exit(), closeRoom: async () => exit(),
  }) as unknown as GameHook,
  Table: ({ st, game, round, onSettled, setRoot, guide }) => (
    <GameThemeProvider flavor={getGame('duel') ?? null}>
    <DuelAudio />
    <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
      {st.phase === 'ended'
        ? <DuelEndScreen key={round} game={game} />
        : <DuelGameScreen key={round} game={game} onSettled={onSettled} />}
      {guide && <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>{guide}</div>}
    </div>
    </GameThemeProvider>
  ),
  Panel: function DuelPanel({ st: _st, ...p }) {
    const F = useFrame()
    return <DuelGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} {...p} />
  },
  ring: () => '#ffbe5c',
}

export default kit
