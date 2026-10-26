import type { ReactNode } from 'react'
import { FrontCard, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// The front row of Age II, as the rules engine gives it to Sam: each accessible card with its price for him.
const Ground = ({ children }: { children: ReactNode }) => (
  <div style={{ ...duelSkinVars, background: duelSkin.ages[2].ground[1], width: 375, padding: '24px 12px 16px', boxSizing: 'border-box', display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>{children}</div>
)
const st = duel.situation('ageII')
const open = duel.slotViews(st, duel.you).filter(s => s.accessible && !s.taken && s.card)

export const YourTurn = () => (
  <Ground>{open.slice(0, 3).map(s => <FrontCard key={s.index} card={s.card!} cost={s.cost} cover={s.cover} width={110} />)}</Ground>
)
export const Lifted = () => (
  <Ground>{open.slice(0, 3).map((s, i) => <FrontCard key={s.index} card={s.card!} cost={s.cost} cover={s.cover} width={110} selected={i === 1} />)}</Ground>
)
export const WaitingForThem = () => (
  <Ground>{open.slice(0, 3).map(s => <FrontCard key={s.index} card={s.card!} cost={s.cost} cover={s.cover} width={110} dim />)}</Ground>
)
