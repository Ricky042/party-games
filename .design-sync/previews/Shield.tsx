import { Shield, duelSkin, duelSkinVars } from 'party-games-ds'

// Military shields, one to three.
export const Counts = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 16, justifyContent: 'center' }}>
    <Shield n={1} size={28} /><Shield n={2} size={28} /><Shield n={3} size={28} />
  </div>
)
