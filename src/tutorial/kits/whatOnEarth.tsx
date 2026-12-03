// What On Earth's tutorial kit: the real play screen in the game's lamp, with the guide above it and the
// design-system panel. The turn clock is frozen (kit.clock). The Translator card is keyed on the turn, not on the
// deadline (which the host thaws afresh on every tick), so it stays dealt while you read.
import { useEffect } from 'react'
import type { WOEGameState } from '../../types/whatOnEarth'
import { WhatOnEarthPlayScreen } from '../../screens/WhatOnEarthPlayScreen'
import { flattenForFirebase } from '../../utils/firebasePaths'
import { WOE_ME } from '../whatOnEarth'
import { LampPanel, LampTable, lampFakeGame, lampRing } from './lampParts'
import type { TutorialKit, TutorialTableProps } from '../kit'

function WhatOnEarthTable({ st, game, round, onSettled, setRoot, guide }: TutorialTableProps<WOEGameState>) {
  useEffect(() => { onSettled(true) }, [onSettled, round])  // again on each new table (a step with a table of its own unsettles it)
  return (
    <LampTable gameId="whatOnEarth" setRoot={setRoot} guide={guide}>
      <WhatOnEarthPlayScreen key={round} game={game} turnKey={st.turnIndex + 1} />
    </LampTable>
  )
}

const kit: TutorialKit<WOEGameState> = {
  clock: true,
  fakeGame: (st, save, exit) => lampFakeGame('woe', st, WOE_ME, u => save(flattenForFirebase(u)), exit),
  Table: WhatOnEarthTable,
  Panel: ({ st: _st, ...p }) => <LampPanel {...p} />,
  ring: () => lampRing('whatOnEarth'),
}

export default kit
