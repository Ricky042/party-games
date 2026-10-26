import { ResourceChip, duelArt, duelSkin, duelSkinVars } from 'party-games-ds'

// The five resources (on a card's face, as the game draws them), and dimmed when you don't make one.
const Row = ({ dim }: { dim?: boolean }) => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 14, justifyContent: 'center' }}>
    {duelArt.RESOURCE_ORDER.map(r => <ResourceChip key={r} r={r} size={32} dim={dim} />)}
  </div>
)
export const EveryResource = () => <Row />
export const NotMade = () => <Row dim />
