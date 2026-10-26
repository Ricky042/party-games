import { ScienceGlyph, duelArt, duelSkin, duelSkinVars, type } from 'party-games-ds'

// The seven science symbols; dimmed are the ones a city doesn't have.
export const EverySymbol = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.card.face, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
    {duelArt.SCIENCE_ORDER.map(s => (
      <div key={s} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 44 }}>
        <ScienceGlyph s={s} size={36} />
        <span style={{ ...type.small, fontSize: 11, color: duelSkin.card.inkSoft }}>{duelArt.SCIENCE[s].name}</span>
      </div>
    ))}
  </div>
)
export const InACity = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.plate, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 6, justifyContent: 'center' }}>
    {duelArt.SCIENCE_ORDER.map((s, i) => <ScienceGlyph key={s} s={s} size={36} dim={i % 3 === 2} />)}
  </div>
)
