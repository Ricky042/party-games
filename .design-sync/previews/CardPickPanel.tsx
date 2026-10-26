import type { CSSProperties } from 'react'
import { CardPickPanel, DuelScene, DuelBackdrop, duel } from 'party-games-ds'

// Choosing one card: a Wonder's "discard one of theirs", or the Mausoleum's "from the discard pile".
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const st = duel.situation('ageIII')
const theirs = st.players[duel.them].city.map(id => duel.cards[id]).filter(c => c && (c.colour === 'brown' || c.colour === 'grey'))
const discards = st.discard.map(id => duel.cards[id]).filter(Boolean)

export const DiscardOneOfTheirs = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={3} horizon={152} />
    <CardPickPanel title="Discard one of theirs" line="Choose one of Priya’s cards to put on the discard pile." cards={theirs}
      picked={theirs[0]?.id} action={c => `Discard their ${c.name}`} onAct={() => {}} />
  </DuelScene></div>
)
export const FromTheDiscardPile = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={3} horizon={152} />
    <CardPickPanel title="From the discard pile" line="Build one of these for free." cards={discards.slice(0, 6)} action={c => `Build ${c.name}`} />
  </DuelScene></div>
)
