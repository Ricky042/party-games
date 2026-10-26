import type { CSSProperties } from 'react'
import { WonderReadPanel, DuelScene, DuelBackdrop, duel } from 'party-games-ds'

// A Wonder read in full over the table, as DuelGameScreen opens it. The phone inside the card is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const st = duel.situation('ageII')
const me = duel.you
const mine = st.players[me].wonders
const open = mine.find(w => !w.builtWith) ?? mine[0]

export const YoursUnbuilt = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={2} horizon={152} />
    <WonderReadPanel wonder={duel.wonders[open.wonderId]} theirName="Priya" state="open" owner="Yours"
      cost={duel.costViewOf(st, me, duel.wonderPrice(st, me, open.wonderId))} />
  </DuelScene></div>
)
export const Theirs = () => (
  <div style={phone}><DuelScene><DuelBackdrop age={2} horizon={152} />
    <WonderReadPanel wonder={duel.wonders[st.players[duel.them].wonders[0].wonderId]} theirName="Priya"
      state={st.players[duel.them].wonders[0].builtWith ? 'built' : 'open'} owner="Priya’s" />
  </DuelScene></div>
)
