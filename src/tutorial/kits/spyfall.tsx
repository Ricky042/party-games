// Spyfall's tutorial kit: the real play screen in the game's lamp, the guide in a layer above its sheets, the lamp
// panel. The clock stands still (kit.clock): the screen reads the table thawed to the present, and the vote's window
// (`activeVote.deadline`, held as "ms left") is handed over as that much time from now.
import { useEffect } from 'react'
import type { SpyfallGameState } from '../../types/spyfall'
import { SpyfallPlayScreen } from '../../screens/SpyfallPlayScreen'
import { flattenForFirebase } from '../../utils/firebasePaths'
import { LampPanel, LampTable, lampFakeGame, lampRing } from './lampParts'
import { SPY_ME } from '../spyfall'
import type { TutorialKit } from '../kit'

/** the screen is idle: the lamp screens play nothing the guide has to wait for */
function Settled({ onSettled }: { onSettled: (s: boolean) => void }) {
  useEffect(() => { onSettled(true) }, [onSettled])
  return null
}

const kit: TutorialKit<SpyfallGameState> = {
  clock: true,
  fakeGame: (st, save, exit) => {
    const shown = st.activeVote && st.activeVote.deadline < 1e11 ? { ...st, activeVote: { ...st.activeVote, deadline: Date.now() + st.activeVote.deadline } } : st
    return lampFakeGame('spyfall', shown, SPY_ME, u => save(flattenForFirebase(u)), exit)
  },
  Table: ({ game, round, onSettled, setRoot, guide }) => (
    <LampTable gameId="spyfall" setRoot={setRoot} guide={guide}>
      <Settled key={`s${round}`} onSettled={onSettled} />
      <SpyfallPlayScreen key={round} game={game} />
    </LampTable>
  ),
  Panel: ({ st: _st, ...p }) => <LampPanel {...p} />,
  ring: () => lampRing('spyfall'),
}

export default kit
