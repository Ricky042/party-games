import { DuelButton, duelSkin, duelSkinVars } from 'party-games-ds'

// The game's own buttons, with LiftView's real labels: one primary (your move), secondary, quiet.
export const Kinds = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.plate, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10 }}>
    <DuelButton kind="primary" label="Build it · 3 coins" />
    <DuelButton label="A Wonder…" />
    <DuelButton label="A Wonder…" disabled sub="none you can build" />
    <DuelButton kind="quiet" label="Put it back" />
  </div>
)
export const CantAfford = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.plate, width: 375, padding: 16, boxSizing: 'border-box' }}>
    <DuelButton kind="primary" label="Discard it · +3 coins" sub="You can't build it: 6 coins, you have 4" />
  </div>
)
