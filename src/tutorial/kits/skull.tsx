// Skull's tutorial kit: the real game screen (it shows the game-over view itself once someone has won) in Skull's lamp,
// the guide in a layer above its sheets, and the lamp guide panel. No clock: nothing in Skull runs on a timer.
import { useEffect } from 'react'
import type { SkullGameState } from '../../types/skull'
import { SkullGameScreen } from '../../screens/SkullGameScreen'
import { flattenForFirebase } from '../../utils/firebasePaths'
import { LampPanel, LampTable, lampFakeGame, lampRing } from './lampParts'
import { SK_ME } from '../skull'
import type { TutorialKit } from '../kit'

const GAME = 'skull'

const kit: TutorialKit<SkullGameState> = {
  fakeGame: (st, save, exit) => lampFakeGame('skull', st, SK_ME, u => save(flattenForFirebase(u)), exit),
  Table: function SkullTable({ game, round, onSettled, setRoot, guide }) {
    // the screen has no beats of its own: always settled
    useEffect(() => { onSettled(true) })
    return (
      <LampTable gameId={GAME} setRoot={setRoot} guide={guide}>
        <SkullGameScreen key={round} game={game} />
      </LampTable>
    )
  },
  Panel: ({ st: _st, ...p }) => <LampPanel {...p} />,
  ring: () => lampRing(GAME),
}

export default kit
