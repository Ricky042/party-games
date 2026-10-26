import { BackCard, duelSkin, duelSkinVars } from 'party-games-ds'

// The face-down cards: one back per Age, and the guilds' own.
export const EveryBack = () => (
  <div style={{ ...duelSkinVars, background: duelSkin.ages[1].ground[1], width: 375, padding: 20, boxSizing: 'border-box', display: 'flex', gap: 12, justifyContent: 'center' }}>
    <BackCard age={1} width={72} />
    <BackCard age={2} width={72} />
    <BackCard age={3} width={72} />
    <BackCard age={3} guild width={72} />
  </div>
)
