import { Effects, duel, duelSkin, duelSkinVars, type } from 'party-games-ds'

// What a card does, as glyphs: one card of each colour from the base game.
const colours = ['brown', 'grey', 'blue', 'green', 'yellow', 'red', 'purple'] as const
const picks = colours.map(col => Object.values(duel.cards).find(c => c.colour === col && c.age === (col === 'purple' ? 3 : 2))!).filter(Boolean)
export const OneOfEachColour = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10 }}>
    {picks.map(c => (
      <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 28 }}>
        <span style={{ ...type.label, color: duelSkin.card.ink, width: 130 }}>{c.name}</span>
        <Effects effects={c.effects} size={22} wrap />
      </div>
    ))}
  </div>
)
