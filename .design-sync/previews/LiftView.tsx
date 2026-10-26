import type { CSSProperties } from 'react'
import { LiftView, DuelScene, DuelBackdrop, DuelBar, duel } from 'party-games-ds'

// A card lifted from Age II's front row, as DuelGameScreen draws it: its price for Sam line by line, then build,
// discard for coins, or build a Wonder. The card is 423 × 860, so the phone inside its margins is 375 × 812.
const phone = { position: 'relative', width: 375, height: 812, overflow: 'hidden', transform: 'translateZ(0)', '--pg-app-h': '812px' } as CSSProperties
const st = duel.situation('ageII')
const me = duel.you
const open = duel.slotViews(st, me).filter(s => s.accessible && !s.taken && s.card)

function Lift({ k }: { k: number }) {
  const s = open[k % open.length]
  const card = s.card!
  const chainCard = card.chainFrom ? st.players[me].city.map(id => duel.cards[id]).find(c => c?.chainTo === card.chainFrom)?.name : undefined
  const anyWonder = st.players[me].wonders.some(w => !w.builtWith && duel.costViewOf(st, me, duel.wonderPrice(st, me, w.wonderId)).kind !== 'short')
  const reveals = duel.revealsIfTaken(st, s.index)
  return (
    <div style={phone}>
      <DuelScene>
        <DuelBackdrop age={2} horizon={152} />
        <DuelBar age={2} code="K7QM2X" />
        <LiftView card={card} cost={duel.costViewOf(st, me, duel.cardPrice(st, me, card))} theirName="Priya" chainCard={chainCard}
          discardCoins={duel.discardValue(st, me)} anyWonder={anyWonder}
          hint={reveals ? `Taking it turns over ${reveals} card${reveals === 1 ? '' : 's'}.` : undefined} />
      </DuelScene>
    </div>
  )
}
export const FirstCard = () => <Lift k={0} />
export const SecondCard = () => <Lift k={1} />
