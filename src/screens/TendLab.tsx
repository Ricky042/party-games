// The Tend lab at /#/tend-lab: the lobby on pretend data, as the host or a guest, with 1 to 6 seated, the Advanced tasks
// switch, and a pretend (not saved) Start. Nothing here touches the database. Use the phone-size preview at /#/devices
// for 375, 390 and 430 wide.
import { useState } from 'react'
import { TendLobby } from '../components/tend/Lobby'
import { TEND, TEND_FONT } from '../components/tend/theme'
import { TEND_MAX_PLAYERS } from '../utils/tend/tendLogic'

const NAMES = ['Mara', 'Jonas', 'Priya', 'Tomasz', 'Beatrix', 'Ollie']

export default function TendLab() {
  const [count, setCount] = useState(3)
  const [host, setHost] = useState(true)
  const [advanced, setAdvanced] = useState(false)
  const [away, setAway] = useState(false)
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const seats = NAMES.slice(0, count).map((name, i) => ({ id: `p${i}`, name, isHost: i === 0, away: away && i === 1 }))
  const chip = (on: boolean) => ({
    appearance: 'none', minHeight: 44, padding: '0 12px', borderRadius: 10, cursor: 'pointer', fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 13,
    background: on ? TEND.mint : TEND.fieldRaised, color: on ? TEND.field : TEND.paperText, border: `1.5px solid ${on ? TEND.mint : TEND.fieldEdge}`,
  } as const)
  return (
    <>
      <TendLobby roomCode="K7QM2D" seats={seats} maxSeats={TEND_MAX_PLAYERS} minSeats={1} meId={host ? 'p0' : `p${Math.min(1, count - 1)}`} amHost={host && count > 0}
        advanced={advanced} error={note} onLeave={() => setNote('Leave and Close ask first in the real room.')}
        onAdvanced={setAdvanced} onStart={() => setNote('Start deals the table in the real room.')} />
      {/* the lab's own controls: a small button that opens the strip, so the code and Start stay visible */}
      <button style={{ ...chip(open), position: 'fixed', right: 8, top: 'calc(var(--pg-safe-top, 0px) + 60px)', zIndex: 6, minWidth: 44 }} onClick={() => setOpen(!open)}>Lab</button>
      {open && (
        <div style={{ position: 'fixed', left: 8, right: 8, top: 'calc(var(--pg-safe-top, 0px) + 108px)', zIndex: 5, display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center', background: 'rgba(14,36,27,.96)', borderRadius: 12, padding: 6 }}>
          {[1, 2, 3, 4, 5, 6].map(n => <button key={n} style={{ ...chip(count === n), minWidth: 44 }} onClick={() => setCount(n)}>{n}</button>)}
          <button style={chip(host)} onClick={() => setHost(!host)}>{host ? 'Host' : 'Guest'}</button>
          <button style={chip(away)} onClick={() => setAway(!away)}>Away</button>
          <button style={chip(false)} onClick={() => { window.location.hash = '#/labs' }}>Labs</button>
        </div>
      )}
    </>
  )
}
