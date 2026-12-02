// Duel for Middle-earth's tutorial kit: the real game screen in its theme, the guide in a .v2 layer above it, and the
// popup-card guide panel (components/lotr/GuidePanel.tsx).
import type { LotrState } from '../../types/lotr'
import { GameThemeProvider } from '../../design/theme'
import { getGame } from '../../design/games'
import { LotrGameScreen } from '../../screens/LotrGameScreen'
import { useFrame } from '../../components/lotr/frame'
import { AMB } from '../../components/lotr/Card'
import { GuidePanel } from '../../components/lotr/GuidePanel'
import { LotrAudio } from '../../components/lotr/LotrAudio'
import { TUT_ME } from '../lotr'
import type { GameHook, TutorialKit } from '../kit'

const kit: TutorialKit<LotrState> = {
  fakeGame: (st, save, exit) => ({
    lotrGameState: st, myPlayerId: TUT_ME, lotrAmHost: true, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { save(paths) },
    leaveGame: async () => exit(), closeRoom: async () => exit(),
  }) as unknown as GameHook,
  Table: ({ st, game, round, onSettled, setRoot, guide }) => (
    <GameThemeProvider flavor={getGame('lotr') ?? null}>
      <LotrAudio st={st} me={TUT_ME} />
      <div className="lotr" ref={setRoot}>
        <LotrGameScreen key={round} game={game} onSettled={onSettled} />
        {guide && <div className="v2" style={{ background: 'transparent', pointerEvents: 'none', zIndex: 80 }}>{guide}</div>}
      </div>
    </GameThemeProvider>
  ),
  Panel: function LotrPanel({ st: _st, ...p }) {
    const F = useFrame()
    return <GuidePanel F={F} {...p} />
  },
  ring: () => AMB,
}

export default kit
