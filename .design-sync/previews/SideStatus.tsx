import { SideStatus, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// Each side's status plate in Age II: coins, what it makes, science, shields, points.
const st = duel.situation('ageII')
export const BothSides = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.ages[2].ground[1], width: 375, padding: 12, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10 }}>
    <SideStatus city={duel.citySummary(st, duel.them, duel.you)} side="them" />
    <SideStatus city={duel.citySummary(st, duel.you, duel.you)} side="you" turn />
  </div>
)
