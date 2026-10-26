import { CostBadge, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// A card's price for you, from the engine: free, by chain, coins, or more than you have. Taken from the Age II and
// Age III front rows (every accessible card's cost for Sam).
const costs = ['ageI', 'ageII', 'ageIII'].flatMap(id => duel.slotViews(duel.situation(id), duel.you).filter(s => s.cost).map(s => s.cost!))
const seen = new Set<string>()
const kinds = costs.filter(c => (seen.has(c.kind) ? false : (seen.add(c.kind), true)))
export const EveryKind = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
    {kinds.map(c => <CostBadge key={c.kind} cost={c} size={22} />)}
  </div>
)
export const Wide = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
    {kinds.map(c => <CostBadge key={c.kind} cost={c} size={22} wide />)}
  </div>
)
