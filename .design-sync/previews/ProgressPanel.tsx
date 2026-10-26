import type { CSSProperties } from 'react'
import { ProgressPanel, DuelScene, DuelBackdrop, duel } from 'party-games-ds'

// The panel for a pair of science symbols, with the tokens actually on the board in that game.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const st = duel.situation('progress')
const tokens = (st.pending?.options ?? []).map(id => duel.progress[id]).filter(Boolean)

export const APair = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={st.age} horizon={152} />
    <ProgressPanel title="A pair of symbols" line="Two of the same science symbol: take a progress token." tokens={tokens} />
  </DuelScene></div>
)
export const OneChosen = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={st.age} horizon={152} />
    <ProgressPanel title="A pair of symbols" line="Two of the same science symbol: take a progress token." tokens={tokens} picked={tokens[1]?.id} onTake={() => {}} />
  </DuelScene></div>
)
