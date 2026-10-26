import { Coin, duelSkin, duelSkinVars } from 'party-games-ds'

// Coins: a price, a gain, a loss.
export const Values = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.plate, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 14, alignItems: 'center', justifyContent: 'center' }}>
    <Coin n={1} size={28} /><Coin n={3} size={28} /><Coin n="+4" size={28} /><Coin n={2} size={28} minus /><Coin size={28} />
  </div>
)
