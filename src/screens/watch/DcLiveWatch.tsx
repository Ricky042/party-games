// A watcher of a DC game, seeing what a player sees (decision 637): the real DC screens (hand, table, takeovers, news,
// the end) drawn from the room's full state, read only, from one seat that stays (the first person at the table). Nothing
// is added to the screen but a bar over the table's own bottom bar: who is watched, the emote button, Stop watching.
// Read-only is kept in one place, `spectator` on DcGameScreen; the game object is built by spectatorGame.
import { useMemo, useState } from 'react'
import type { CSSProperties } from 'react'
import type { DcState } from '../../types/dc'
import { waitingOn } from '../../utils/dcLogic'
import { DcAudio } from '../../components/dc/DcAudio'
import { dcBed, dcFlavour } from '../../audio/derive/dcCues'
import { Icon } from '../../design/icons'
import { color, font, night } from '../../components/dc/tokens'
import { spectatorGame } from './spectatorGame'
import { DcGameScreen } from '../DcGameScreen'
import { DcEndScreen } from '../DcEndScreen'
import { CrowdPicker } from '../../components/crowd/CrowdPicker'

/** The bar over the table's own bottom bar (the rack, undo and so on do nothing for a watcher): 102 like it, plus the safe area. */
const BAR = 102

/** The seat to follow: the turn's, else the first one asked (the hero draft), else the first seat. */
export function followSeat(gs: DcState): string {
  const order = gs.seatOrder.filter(id => gs.players[id])
  const t = gs.turn?.pid
  if (t && order.includes(t)) return t
  return waitingOn(gs).find(id => order.includes(id)) ?? order[0] ?? ''
}

/** The one screen a watcher sees, and keeps: the first person at the table (the host), else the turn's seat. No bots. */
export function watchSeat(gs: DcState): string {
  const order = gs.seatOrder.filter(id => gs.players[id])
  return order.find(id => !gs.players[id].bot) ?? followSeat(gs)
}

const chip: CSSProperties = {
  flex: 'none', minWidth: 44, height: 44, padding: 0, borderRadius: 22, boxSizing: 'border-box', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
  border: '1.5px solid rgba(238,224,196,.35)', background: 'transparent', color: color.newsprint, touchAction: 'manipulation',
}

/** The room as one player's screen, from the first seat, and nothing else on it but the bar at the bottom: the part that
 *  needs no Firebase (the lab and the tests use it on a local table). */
export function DcLiveWatchView({ gs, onLeave, write, room }: { gs: DcState; onLeave: () => void
  /** the room's code: with it the bar has the crowd emote button (watchers only send there) */
  room?: string
  /** the lab's and tests' spy on what the screens write (always nothing) */
  write?: (paths: Record<string, unknown>) => Promise<void> }) {
  const [first] = useState(() => watchSeat(gs))
  // the seat stays; one that left the table goes to the first person left
  const shown = gs.players[first] && gs.seatOrder.includes(first) ? first : watchSeat(gs)
  const game = useMemo(() => spectatorGame(gs, shown, onLeave, write), [gs, shown, onLeave, write])
  const dark = gs.set === 'jld'
  const name = gs.players[shown]?.name ?? ''
  return (
    <div style={{ position: 'relative', height: 'var(--pg-app-h, 100dvh)', overflow: 'hidden', background: dark ? night.bar : color.ink }}>
      {gs.phase === 'playing'
        ? <DcGameScreen key={shown} game={game} spectator />
        : <DcEndScreen key={shown} game={game} spectator />}
      {/* over the table's own bottom bar */}
      <div role="group" aria-label="Watching" data-sfx-ignore="" style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 60, boxSizing: 'border-box', height: `calc(${BAR - 34}px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))`,
        padding: '0 12px var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))', display: 'flex', alignItems: 'center', gap: 10,
        background: dark ? night.bar : color.ink, borderTop: '1px solid rgba(238,224,196,.18)', color: color.newsprint,
      }}>
        <span aria-hidden style={{ flex: 'none', display: 'flex', color: color.gold }}><Icon name="eye" size={22} strokeWidth={2} /></span>
        <div style={{ flex: 1, minWidth: 0, fontFamily: font.display, letterSpacing: '.05em', textTransform: 'uppercase', lineHeight: 1.05 }}>
          <div style={{ fontSize: 12, opacity: 0.7 }}>Watching</div>
          <div style={{ fontSize: 20, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</div>
        </div>
        {room && <CrowdPicker room={room} dc inline />}
        <button type="button" className="pg-focus" aria-label="Stop watching" onClick={onLeave} style={chip}>
          <Icon name="leave" size={20} strokeWidth={2} />
        </button>
      </div>
    </div>
  )
}

/** The watcher's table in a live room (the room's state read by useDcWatchFeed): the sound bed, and the table. */
export function DcLiveWatch({ gs, onLeave, room }: { gs: DcState; onLeave: () => void; room?: string }) {
  return (
    <>
      <DcAudio bed={dcBed(gs)} flavour={dcFlavour(gs)} />
      <DcLiveWatchView gs={gs} onLeave={onLeave} room={room} />
    </>
  )
}
