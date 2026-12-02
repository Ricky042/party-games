// The DC Deck-Building Game's tutorial kit: the real game screen (the end screen once it's over) with its sound, the guide
// in a layer above the takeovers, and the Newsstand guide panel (components/dc/GuidePanel.tsx; night in Justice League Dark).
import type { DcState } from '../../types/dc'
import { DcGameScreen } from '../../screens/DcGameScreen'
import { DcEndScreen } from '../../screens/DcEndScreen'
import { DcAudio } from '../../components/dc/DcAudio'
import { dcBed, dcFlavour } from '../../audio/derive/dcCues'
import { useFrame } from '../../components/lotr/frame'
import { DcGuidePanel } from '../../components/dc/GuidePanel'
import { color, night } from '../../components/dc/tokens'
import { DC_ME } from '../dc'
import type { GameHook, TutorialKit } from '../kit'

const kit: TutorialKit<DcState> = {
  fakeGame: (st, save, exit) => ({
    dcGameState: st, myPlayerId: DC_ME, dcAmHost: true, isSoloMode: false,
    updateRoomPaths: async (paths: Record<string, unknown>) => { save(paths) },
    leaveGame: async () => exit(), closeRoom: async () => exit(),
  }) as unknown as GameHook,
  Table: ({ st, game, round, onSettled, setRoot, guide }) => (
    <div ref={setRoot} style={{ position: 'relative', height: 'var(--pg-app-h)', overflow: 'hidden' }}>
      <DcAudio bed={dcBed(st)} flavour={dcFlavour(st)} />
      {st.phase === 'ended'
        ? <DcEndScreen key={round} game={game} />
        : <DcGameScreen key={round} game={game} lab={{ monitor: false }} onSettled={onSettled} />}
      {guide && <div style={{ position: 'absolute', inset: 0, zIndex: 200, pointerEvents: 'none' }}>{guide}</div>}
    </div>
  ),
  Panel: function DcPanel({ st, ...p }) {
    const F = useFrame()
    return <DcGuidePanel W={F.W} safeTop={F.st} safeBottom={F.sb} night={st.set === 'jld'} {...p} />
  },
  ring: st => (st.set === 'jld' ? night.mystic : color.gold),
}

export default kit
