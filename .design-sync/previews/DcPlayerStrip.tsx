import { DcPlayerStrip, DcFrame, DcNight, dc } from 'party-games-ds'

// The players across the top, from the lab's tables, as DcGameScreen builds them.
function Strip({ id, night, note }: { id: string; night?: boolean; note?: string }) {
  const st = dc.situation(id)!
  return (
    <DcNight.Provider value={!!night}>
      <DcFrame on={night ? 'ink' : 'newsprint'} style={{ height: 'auto',  width: 375 }}><DcPlayerStrip seats={dc.seats(st, 'p0', () => false)} note={note} onSeatPress={() => {}} /></DcFrame>
    </DcNight.Provider>
  )
}
export const YourTurn = () => <Strip id="play" />
export const SomeoneElses = () => <Strip id="watch-play" note="You’re next" />
export const JusticeLeagueDark = () => <Strip id="jld-circle" night />
