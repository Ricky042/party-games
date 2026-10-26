import { PrintedCost, duel, duelSkin, duelSkinVars, type } from 'party-games-ds'

// The cost printed on a card (what it asks, before your city pays any of it).
const picks = ['ageI', 'ageII', 'ageIII'].map(id => duel.slotViews(duel.situation(id), duel.you).find(s => s.card && (s.card.cost.resources?.length ?? 0) > 1)?.card).filter(Boolean)
export const OnCards = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12 }}>
    {picks.map(c => (
      <div key={c!.id} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ ...type.label, color: duelSkin.card.ink, width: 130 }}>{c!.name}</span>
        <PrintedCost cost={c!.cost} size={18} />
      </div>
    ))}
  </div>
)
