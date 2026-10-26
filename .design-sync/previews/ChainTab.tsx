import { ChainTab, duelArt, duelSkin, duelSkinVars } from 'party-games-ds'

// The chain symbols: on the card that gives one, and on the card it makes free.
const chains = Object.keys(duelArt.CHAINS).slice(0, 8)
export const GivesAndTakes = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
    <div style={{ display: 'flex', gap: 10 }}>{chains.map(c => <ChainTab key={c} chain={c} gives size={22} />)}</div>
    <div style={{ display: 'flex', gap: 10 }}>{chains.map(c => <ChainTab key={c} chain={c} size={22} />)}</div>
  </div>
)
