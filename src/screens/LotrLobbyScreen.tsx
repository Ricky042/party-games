import { useState } from 'react'
import type { CSSProperties } from 'react'
import type { useGame } from '../hooks/useGame'
import type { LotrPlayer, Side } from '../types/lotr'
import { ConfirmRoomExit } from '../components/shared'
import { Brazier, Mark, SideToken, Stars, Ui } from '../components/lotr/Parts'
import { Stage } from '../components/lotr/Stage'
import { lotrPatch, startLotr } from '../utils/lotrLogic'

type GameHook = ReturnType<typeof useGame>

/** A y from design's 375 × 812 frames (status bar 47), placed below this phone's own safe area. */
const at = (y: number) => `calc(var(--safe-top) + ${y - 47}px)`
const other = (s: Side): Side => (s === 'fellowship' ? 'sauron' : 'fellowship')
const SIDE_NAME: Record<Side, string> = { fellowship: 'Fellowship', sauron: 'Sauron' }

/**
 * Duel for Middle-earth's lobby (final_A/lotr, frame L1): the room code under the night sky, the two players as
 * beacons on two hills, who plays which side, and "Light the beacons" to start.
 */
export function LotrLobbyScreen({ game }: { game: GameHook }) {
  const { lotrGameState: gs, lotrAmHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | undefined>()
  if (!gs) return null
  const seats = gs.seatOrder.filter(id => gs.players[id])
  const host = gs.players[gs.hostId] ?? gs.players[seats[0]]
  const guest = seats.map(id => gs.players[id]).find(p => p.id !== host?.id)
  const random = gs.hostSide === 'random'
  const hostSide: Side | null = random ? null : gs.hostSide as Side
  const sideOf = (p: LotrPlayer): Side | null => (!hostSide ? null : p.id === host?.id ? hostSide : other(hostSide))
  const otherName = (myPlayerId === host?.id ? guest?.name : host?.name)

  async function setSides(next: LotrStateHostSide) {
    if (!gs || !lotrAmHost) return
    try { await updateRoomPaths({ hostSide: next }) } catch { setError('Couldn’t change the sides. Check your connection.') }
  }
  async function start() {
    if (!gs) return
    const next = startLotr(gs, Math.random)
    if (!next) { setError('Both players need to be here to start.'); return }
    setError(undefined)
    try { await updateRoomPaths(lotrPatch(gs, next)) } catch { setError('Couldn’t start the game. Check your connection and try again.') }
  }

  const code = gs.roomCode.length === 6 ? `${gs.roomCode.slice(0, 3)} ${gs.roomCode.slice(3)}` : gs.roomCode

  return (
    <Stage>
      <div className="abs sky" style={{ height: at(540) }} />
      <Stars dy={0} />
      <div className="moon" style={{ left: 300, top: at(70), width: 30, height: 30 }} />
      <div className="abs" style={{ left: 16, right: 16, top: at(84), textAlign: 'center', font: '400 38px/42px var(--disp)' }}>
        Duel for<br />Middle-earth
      </div>
      <div className="abs sht" style={{ left: 0, right: 0, top: at(178), textAlign: 'center' }}>Two players · about 30 minutes</div>
      <div className="abs" style={{ left: 16, right: 16, top: at(214), textAlign: 'center' }}>
        <div className="sht">Room code</div>
        <div style={{ font: '600 50px/58px var(--ui)' }}>{code}</div>
        <div className="sht">{otherName ? `Read it out to ${otherName}` : 'Read it out to the other player'}</div>
      </div>

      {/* two hills, snow on their peaks, the near ridge */}
      <div className="mt" style={{ top: at(330), height: 210, background: '#2A2740', clipPath: 'polygon(0 40%,12% 22%,24% 8%,34% 30%,50% 45%,66% 28%,76% 6%,88% 24%,100% 40%,100% 100%,0 100%)' }} />
      <div className="mt" style={{ top: at(330), height: 210, background: '#C9C4D6', opacity: 0.5, clipPath: 'polygon(20% 15%,24% 8%,28% 15%,26% 13%,24% 16%,22% 13%,72% 14%,76% 6%,80% 14%,78% 12%,76% 15%,74% 12%)' }} />
      <div className="mt" style={{ top: at(410), height: 130, background: '#1A1A1E', clipPath: 'polygon(0 30%,25% 10%,50% 35%,75% 8%,100% 30%,100% 100%,0 100%)' }} />

      {host && <Seat left={22} top={at(354)} p={host} side={sideOf(host)} me={host.id === myPlayerId}
        role={`Host · ${hostSide ? SIDE_NAME[hostSide] : 'Drawn at start'}`} />}
      {guest
        ? <Seat left={203} top={at(350)} p={guest} side={sideOf(guest)} me={guest.id === myPlayerId}
            role={sideOf(guest) ? SIDE_NAME[sideOf(guest) as Side] : 'Drawn at start'} />
        : <Seat left={203} top={at(350)} side={null} me={false} role="" />}

      <div className="abs sht l1-sides-label" style={{ left: 16 }}>Sides</div>
      <div className="abs row l1-sides" style={{ left: 16, right: 16, gap: 8 }}>
        <div className="segs" role="radiogroup" aria-label="Sides">
          <button className={`seg${random ? ' on' : ''}`} role="radio" aria-checked={random} disabled={!lotrAmHost}
            onClick={() => setSides('random')}><Ui name="dice" size={18} />Random</button>
          <button className={`seg${random ? '' : ' on'}`} role="radio" aria-checked={!random} disabled={!lotrAmHost}
            onClick={() => random && setSides('fellowship')}><Ui name="crown" size={18} />Host picks</button>
        </div>
        {lotrAmHost && (
          <button className="swap" aria-label="Swap sides" disabled={random} style={{ opacity: random ? 0.4 : 1 }}
            onClick={() => hostSide && setSides(other(hostSide))}><Ui name="swap" size={22} /></button>
        )}
      </div>

      {error && <div className="abs sht" role="alert" style={{ left: 16, right: 16, bottom: `calc(var(--safe-bottom) + 76px)`, textAlign: 'center', color: '#E5664A' }}>{error}</div>}
      <div className="abs btns" style={{ left: 16, right: 16, bottom: `calc(var(--safe-bottom) + 12px)` }}>
        {lotrAmHost
          ? <button className="bt p" disabled={!guest} onClick={start}>
              <Mark name="parts/flame" size={20} />{guest ? 'Light the beacons' : 'Waiting for a player'}
            </button>
          : <div className="sht" style={{ flex: 1, height: 50, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              Waiting for {host?.name ?? 'the host'} to light the beacons
            </div>}
      </div>

      {/* Not in the frame: every lobby needs a way out (an answer to the spec, docs/games/lotr.md) */}
      <button className="abs iconbt" aria-label={lotrAmHost ? 'Close the room' : 'Leave the room'}
        style={{ left: 6, top: `calc(var(--safe-top) + 2px)` }} onClick={() => setConfirming(lotrAmHost ? 'close' : 'leave')}>
        <Ui name="close" size={20} />
      </button>
      {confirming && (
        <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
          onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
      )}
    </Stage>
  )
}

type LotrStateHostSide = 'random' | Side

/** A seat as a beacon on its hill: the brazier (amber yours, red theirs, unlit before sides are drawn), token, name, role. */
function Seat({ left, top, p, side, me, role }: { left: number; top: string; p?: LotrPlayer; side: Side | null; me: boolean; role: string }) {
  const style: CSSProperties = { left, top, width: 150, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }
  return (
    <div className="abs" style={style}>
      <Brazier lit={!p || !side ? null : me ? 'you' : 'them'} scale={1.8} style={{ marginBottom: 22 }} />
      <SideToken side={side ?? 'none'} size={40} />
      <b style={{ font: '700 17px var(--ui)', marginTop: 8, opacity: p ? 1 : 0.6 }}>
        {p ? (me ? `${p.name} · you` : p.name) : 'Waiting for a player'}
      </b>
      {p && <span className="sht">{p.connected === false ? `${role} · away` : role}</span>}
    </div>
  )
}
