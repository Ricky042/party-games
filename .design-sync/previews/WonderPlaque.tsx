import { WonderPlaque, duel, duelSkin, duelSkinVars } from 'party-games-ds'

// Sam's four Wonders in Age III: built, open with its price for him, or out of the game.
const st = duel.situation('ageIII')
const me = duel.you
const rows = st.players[me].wonders.map(w => {
  const wonder = duel.wonders[w.wonderId]
  const cost = w.builtWith ? null : duel.costViewOf(st, me, duel.wonderPrice(st, me, w.wonderId))
  return { wonder, state: (w.builtWith ? 'built' : w.out ? 'out' : 'open') as 'built' | 'out' | 'open', cost }
})
const Ground = ({ children }: { children: React.ReactNode }) => (
  <div style={{ ...duelSkinVars, background: duelSkin.plate, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 8 }}>{children}</div>
)
export const YourWonders = () => <Ground>{rows.map(r => <WonderPlaque key={r.wonder.id} wonder={r.wonder} state={r.state} cost={r.cost} width="100%" />)}</Ground>
export const Compact = () => <Ground>{rows.map(r => <WonderPlaque key={r.wonder.id} wonder={r.wonder} state={r.state} cost={r.cost} width="100%" compact />)}</Ground>
export const Chosen = () => <Ground><WonderPlaque wonder={rows[0].wonder} cost={rows[0].cost} width="100%" selected /></Ground>
