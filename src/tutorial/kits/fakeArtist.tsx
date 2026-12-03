// A Fake Artist Goes to New York's tutorial kit: the draw screen until the drawing is done, then the guess, vote and
// result screen, in the game's lamp, with the guide above them and the design-system panel. The draw, guess and vote
// clocks are frozen (kit.clock): the host thaws the table for the screen on a tick.
import { useEffect } from 'react'
import type { FAGameState } from '../../types/fakeArtist'
import { FakeArtistDrawScreen } from '../../screens/FakeArtistDrawScreen'
import { FakeArtistRevealScreen } from '../../screens/FakeArtistRevealScreen'
import { flattenForFirebase } from '../../utils/firebasePaths'
import { FA_ME } from '../fakeArtist'
import { LampPanel, LampTable, lampFakeGame, lampRing } from './lampParts'
import type { TutorialKit, TutorialTableProps } from '../kit'

function FakeArtistTable({ st, game, round, onSettled, setRoot, guide }: TutorialTableProps<FAGameState>) {
  // nothing here plays a beat of its own: the guide may show as soon as the table is up
  useEffect(() => { onSettled(true) }, [onSettled, round])  // again on each new table (a step with a table of its own unsettles it)
  const drawing = st.phase === 'wordReveal' || st.phase === 'drawing'
  return (
    <LampTable gameId="fakeArtist" setRoot={setRoot} guide={guide}>
      {drawing ? <FakeArtistDrawScreen key={`d${round}`} game={game} /> : <FakeArtistRevealScreen key={`r${round}`} game={game} />}
    </LampTable>
  )
}

const kit: TutorialKit<FAGameState> = {
  clock: true,
  fakeGame: (st, save, exit) => lampFakeGame('fa', st, FA_ME, u => save(flattenForFirebase(u)), exit),
  Table: FakeArtistTable,
  Panel: ({ st: _st, ...p }) => <LampPanel {...p} />,
  ring: () => lampRing('fakeArtist'),
}

export default kit
