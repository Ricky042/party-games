import { LiftedCard, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// A card lifted off the front row, read in full.
const st = duel.situation('ageII')
const open = duel.slotViews(st, duel.you).filter(s => s.accessible && !s.taken && s.card)

export const AgeIICards = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.ages[2].ground[1], width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 12, justifyContent: 'center' }}>
    {open.slice(0, 2).map(s => <LiftedCard key={s.index} card={s.card!} width={160} />)}
  </div>
)
