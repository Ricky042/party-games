import { DcHand, DcFrame, DcNight, dc } from 'party-games-ds'

// Your hand of tiles, from the lab's tables; one picked.
function Hand({ id, night }: { id: string; night?: boolean }) {
  const st = dc.situation(id)!
  const cards = st.players.p0.hand.map((inst, i) => ({ key: inst, card: dc.face(inst), selected: i === 2 }))
  return (
    <DcNight.Provider value={!!night}>
      <DcFrame on={night ? 'ink' : 'newsprint'} style={{ width: 375, height: 420, padding: 12, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' }}>
        <DcHand cards={cards} fill onCardPress={() => {}} />
      </DcFrame>
    </DcNight.Provider>
  )
}
export const BaseSet = () => <Hand id="play" />
export const JusticeLeagueDark = () => <Hand id="jld-transform" night />
