import { useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { LotrPlayer, Side } from '../types/lotr'
import { ConfirmRoomExit } from '../components/shared'
import { Mark } from '../components/lotr/Parts'
import { MUT, sideLit } from '../components/lotr/Card'
import { Icon } from '../components/lotr/icons'
import { useFrame } from '../components/lotr/frame'
import { LobbyTitle, LobbyWorld, Seat, WinChips, lobbyGeom } from '../components/lotr/OpeningsV2'
import { lotrPatch, startLotr } from '../utils/lotrLogic'
import { ListedChip, ListingRow, useListing } from '../components/openRooms/Listing'
import type { ListingSkin } from '../components/openRooms/Listing'

type GameHook = ReturnType<typeof useGame>

/** Open rooms in the lobby's own face. */
const LOTR_LISTING: ListingSkin = { font: "'Work Sans', system-ui, sans-serif", ink: '#F3EEE4' }

const other = (s: Side): Side => (s === 'fellowship' ? 'sauron' : 'fellowship')
const SIDE_NAME: Record<Side, string> = { fellowship: 'The Fellowship', sauron: 'Sauron' }

/**
 * Duel for Middle-earth's lobby (final_A/lotr/v2, frames L1 and L1w): the room code under the night sky, the two
 * players as beacons on two hills (lit as each joins, M28), who plays which side, and "Light the beacons" to start.
 */
export function LotrLobbyScreen({ game }: { game: GameHook }) {
  const { lotrGameState: gs, lotrAmHost, myPlayerId, updateRoomPaths, leaveGame, closeRoom } = game
  const F = useFrame()
  const listing = useListing()
  const [confirming, setConfirming] = useState<'leave' | 'close' | null>(null)
  const [error, setError] = useState<string | undefined>()
  if (!gs) return null
  const seats = gs.seatOrder.filter(id => gs.players[id])
  const host = gs.players[gs.hostId] ?? gs.players[seats[0]]
  const guest = seats.map(id => gs.players[id]).find(p => p.id !== host?.id)
  const random = gs.hostSide === 'random'
  const hostSide: Side | null = random ? null : gs.hostSide as Side
  const sideOf = (p: LotrPlayer): Side | null => (!hostSide ? null : p.id === host?.id ? hostSide : other(hostSide))
  const otherName = myPlayerId === host?.id ? guest?.name : host?.name

  async function setSides(next: 'random' | Side) {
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
  const { cy, by } = lobbyGeom(F)
  // Open rooms: the listing row (64) sits above Sides, the first of the settings; the win chips keep clear of it
  const rowH = listing && (listing.isHost || listing.state !== 'off') ? 64 : 0
  const y = by - 70
  const role = (p: LotrPlayer) => {
    const s = sideOf(p)
    const r = s ? SIDE_NAME[s] : 'Drawn at start'
    const base = p.id === host?.id ? `Host · ${r}` : r
    return p.connected === false ? `${base} · away` : base
  }
  // once sides are set each beacon burns its side's colour; drawn at random, yours amber and theirs ember until the start
  const lit = (p?: LotrPlayer) => (!p ? '' : sideOf(p) ? sideLit(sideOf(p)) : p.id === myPlayerId ? 'y' : 'o')
  const nameOf = (p: LotrPlayer) => (p.id === myPlayerId ? `${p.name} · you` : p.name)

  return (
    <div className="lotr" style={{ height: 'var(--pg-app-h)' }}>
      <div className="v2">
        <LobbyWorld F={F} />
        <button className="abs" aria-label={lotrAmHost ? 'Close the room' : 'Leave the room'} onClick={() => setConfirming(lotrAmHost ? 'close' : 'leave')}
          style={{ left: 6, top: F.st + 2, width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#F3EEE4', zIndex: 5 }}><Icon name="x" size={20} /></button>
        <LobbyTitle F={F} />
        {/* Open rooms: the Listed chip in the top bar, clear of the close icon */}
        <div className="abs" style={{ right: 16, top: F.st + 12, zIndex: 5 }}><ListedChip skin={LOTR_LISTING} /></div>
        <div className="abs" style={{ left: 0, top: cy, width: F.W, textAlign: 'center' }}>
          <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT }}>Room code</div>
          <div style={{ font: `600 ${F.c ? 44 : 54}px/1.15 'Work Sans'`, letterSpacing: '.04em' }}>{code}</div>
          <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT }}>{otherName ? `Read it out to ${otherName}` : 'Read it out to the other player'}</div>
        </div>

        {host && <Seat F={F} left side={sideOf(host) ?? 'none'} lit={lit(host)} name={nameOf(host)} role={role(host)} />}
        {guest
          ? <Seat F={F} left={false} side={sideOf(guest) ?? 'none'} lit={lit(guest)} name={nameOf(guest)} role={role(guest)} />
          : <Seat F={F} left={false} side="none" lit="" name="Waiting for a player" role="Not joined yet" faded />}

        <WinChips F={F} y={y - rowH} />
        {rowH > 0 && <ListingRow skin={LOTR_LISTING} style={{ position: 'absolute', left: 16, top: y - 30 - rowH, width: F.W - 32 }} />}
        <div className="abs fl" style={{ left: 16, top: y - 26 }}>Sides</div>
        <div className="abs" style={{ left: 16, top: y, width: F.W - 32, display: 'flex', gap: 8 }}>
          <div role="radiogroup" aria-label="Sides" style={{ flex: 1, display: 'flex', height: 48, borderRadius: 6, border: '1.5px solid rgba(243,238,228,.38)', padding: 3, gap: 3, font: "600 14px 'Work Sans'" }}>
            {([['random', 'dice', 'Random'], ['host', 'crown', 'Host picks']] as const).map(([k, ic, label]) => {
              const on = (k === 'random') === random
              return (
                <button key={k} role="radio" aria-checked={on} disabled={!lotrAmHost} onClick={() => setSides(k === 'random' ? 'random' : (hostSide ?? 'fellowship'))}
                  style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 4, background: on ? '#F3EEE4' : undefined, color: on ? '#1A1A1E' : MUT }}>
                  <Icon name={ic} />{label}
                </button>
              )
            })}
          </div>
          {lotrAmHost && (
            <button aria-label="Swap sides" disabled={random} onClick={() => hostSide && setSides(other(hostSide))}
              style={{ width: 48, height: 48, borderRadius: 6, border: '1.5px solid rgba(243,238,228,.38)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: random ? 0.4 : 1 }}>
              <Icon name="swap" />
            </button>
          )}
        </div>

        {error && <div className="abs" role="alert" style={{ left: 16, right: 16, top: by - 30, textAlign: 'center', font: "500 14px/20px 'Work Sans'", color: '#E5664A' }}>{error}</div>}
        <div className="abs" style={{ left: 16, top: by, width: F.W - 32, display: 'flex' }}>
          {lotrAmHost
            ? <button className="bt p" disabled={!guest} onClick={start}>{guest ? <><Mark name="parts/flame" size={20} />Light the beacons</> : 'Waiting for a player'}</button>
            : <div style={{ flex: 1, height: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', font: "500 14px/20px 'Work Sans'", color: MUT }}>
                Waiting for {host?.name ?? 'the host'} to light the beacons
              </div>}
        </div>

        {confirming && (
          <ConfirmRoomExit kind={confirming} onCancel={() => setConfirming(null)}
            onConfirm={async () => { const k = confirming; setConfirming(null); await (k === 'close' ? closeRoom() : leaveGame()) }} />
        )}
      </div>
    </div>
  )
}
