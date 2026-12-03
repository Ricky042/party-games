// Two Rooms and a Boom's tutorial kit: the real play screen in the game's lamp, the guide in a layer above its sheets,
// the lamp panel. The round clock stands still (kit.clock): the screen reads the table thawed to the present.
import { useEffect } from 'react'
import type { TRBGameState } from '../../types/twoRooms'
import { TwoRoomsPlayScreen } from '../../screens/TwoRoomsPlayScreen'
import { flattenForFirebase } from '../../utils/firebasePaths'
import { LampPanel, LampTable, lampFakeGame, lampRing } from './lampParts'
import { TRB_ME } from '../twoRooms'
import type { TutorialKit } from '../kit'

/** the screen is idle: the lamp screens play nothing the guide has to wait for */
function Settled({ onSettled }: { onSettled: (s: boolean) => void }) {
  useEffect(() => { onSettled(true) }, [onSettled])
  return null
}

const kit: TutorialKit<TRBGameState> = {
  clock: true,
  fakeGame: (st, save, exit) => lampFakeGame('trb', st, TRB_ME, u => save(flattenForFirebase(u)), exit),
  Table: ({ game, round, onSettled, setRoot, guide }) => (
    <LampTable gameId="twoRooms" setRoot={setRoot} guide={guide}>
      <Settled key={`s${round}`} onSettled={onSettled} />
      <TwoRoomsPlayScreen key={round} game={game} />
    </LampTable>
  ),
  Panel: ({ st: _st, ...p }) => <LampPanel {...p} />,
  ring: () => lampRing('twoRooms'),
}

export default kit
