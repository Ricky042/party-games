import { Points, duelSkin, duelSkinVars } from 'party-games-ds'

// Victory points in their laurel.
export const Values = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 16, justifyContent: 'center' }}>
    <Points n={1} size={30} /><Points n={3} size={30} /><Points n={7} size={30} /><Points n={12} size={30} />
  </div>
)
