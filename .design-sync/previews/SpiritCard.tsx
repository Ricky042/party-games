import { SpiritCard, GameThemeProvider, getGame, harmonies } from 'party-games-ds'

// Nature's Spirits: the two dealt to Sam in a real game, each large (240 × 336) as he chooses, and spirits held.
const lamp = getGame('harmonies')!.lamp
const st = harmonies.situation('spirits')
const dealt = (st.players[harmonies.you].spiritChoice ?? []).map(id => harmonies.spiritById[id]).filter(Boolean)
const Large = ({ i, picked }: { i: number; picked?: boolean }) => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', justifyContent: 'center' }}>
      {dealt[i] && <SpiritCard spirit={dealt[i]} size="large" picked={picked} onClick={() => {}} />}
    </div>
  </GameThemeProvider>
)
export const FirstDealtPicked = () => <Large i={0} picked />
export const SecondDealt = () => <Large i={1} />
export const Held = () => (
  <GameThemeProvider flavor={getGame('harmonies')}>
    <div style={{ background: lamp.table, width: 375, padding: 16, boxSizing: 'border-box', display: 'flex', gap: 8, justifyContent: 'center' }}>
      {harmonies.spirits.slice(0, 4).map(s => <SpiritCard key={s.id} spirit={s} size="held" />)}
    </div>
  </GameThemeProvider>
)
