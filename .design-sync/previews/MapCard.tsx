import type { ReactNode } from 'react'
import { MapCard, duel, duelSkin, duelSkinVars, type } from 'party-games-ds'

// A slot in the small map of the structure, in each of its states. MapCard places itself absolutely, so each sits
// in a slot-sized box, as StructureMap places them.
const W = 44, H = Math.round(W * 1.4)
const card = duel.cards[duel.situation('ageII').structure[0].cardId]
const Cell = ({ label, children }: { label: string; children: ReactNode }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, width: 64 }}>
    <span style={{ position: 'relative', width: W, height: H }}>{children}</span>
    <span style={{ ...type.small, fontSize: 12, color: duelSkin.inkSoft, textAlign: 'center' }}>{label}</span>
  </div>
)
const at = { left: 0, top: 0 }
export const EveryState = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.ages[2].ground[1], width: 375, padding: '20px 8px', boxSizing: 'border-box', display: 'flex', rowGap: 14, justifyContent: 'center', flexWrap: 'wrap' }}>
    <Cell label="open"><MapCard card={card} age={2} width={W} state="open" style={at} /></Cell>
    <Cell label="face up"><MapCard card={card} age={2} width={W} state="up" style={at} /></Cell>
    <Cell label="face down"><MapCard age={2} width={W} state="down" style={at} /></Cell>
    <Cell label="a guild"><MapCard age={3} guild width={W} state="down" style={at} /></Cell>
    <Cell label="taken"><MapCard age={2} width={W} state="gone" style={at} /></Cell>
    <Cell label="lifted"><MapCard card={card} age={2} width={W} state="up" mark="lifted" style={at} /></Cell>
    <Cell label="will turn over"><MapCard age={2} width={W} state="down" mark="reveal" style={at} /></Cell>
  </div>
)
