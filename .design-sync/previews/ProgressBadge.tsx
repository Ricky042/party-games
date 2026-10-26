import { ProgressBadge, duel, duelSkin, duelSkinVars, type } from 'party-games-ds'

// Every progress token, as a badge.
export const EveryToken = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.plate, width: 375, padding: 16, boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10 }}>
    {Object.values(duel.progress).map(t => (
      <div key={t.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <ProgressBadge token={t} size={44} />
        <span style={{ ...type.small, fontSize: 11, lineHeight: '13px', color: duelSkin.plateInkSoft, textAlign: 'center' }}>{t.name}</span>
      </div>
    ))}
  </div>
)
