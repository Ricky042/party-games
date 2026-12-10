// A watcher of a DC game, seeing what a player sees (decision 637): the real DC screens (hand, table, takeovers, news,
// the end) drawn from the room's full state, read only. By default it follows the seat whose turn it is; the seat picker
// looks from another. A strip on top says whose screen it is, has "Follow turn" and "Stop watching".
// Read-only is kept in one place, `spectator` on DcGameScreen; the game object is built by spectatorGame.
// The table is keyed by seat, so a switch reloads it cleanly, and a followed turn moves the view only once the screen has
// settled (no motion, no takeover, no sheet up), never mid-play.
import { useCallback, useEffect, useMemo, useState } from 'react'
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

const BAR = 44
const TOP = 'var(--pg-safe-top, env(safe-area-inset-top, 0px))'

/** The seat to start on and follow: the turn's, else the first one asked (the hero draft), else the first seat. */
export function followSeat(gs: DcState): string {
  const order = gs.seatOrder.filter(id => gs.players[id])
  const t = gs.turn?.pid
  if (t && order.includes(t)) return t
  return waitingOn(gs).find(id => order.includes(id)) ?? order[0] ?? ''
}

const chip = (on: boolean): CSSProperties => ({
  flex: 'none', minWidth: 32, height: 32, padding: on ? '0 10px' : '0 6px', borderRadius: 16, boxSizing: 'border-box', cursor: 'pointer',
  border: '1.5px solid ' + (on ? color.gold : 'rgba(238,224,196,.35)'), background: on ? color.gold : 'transparent', color: on ? color.ink : color.newsprint,
  fontFamily: font.display, fontSize: 15, letterSpacing: '.04em', textTransform: 'uppercase', whiteSpace: 'nowrap', touchAction: 'manipulation',
})

/** The room as it is, from one seat at a time: the part that needs no Firebase (the lab and the tests use it on a local table). */
export function DcLiveWatchView({ gs, onLeave, write, room }: { gs: DcState; onLeave: () => void
  /** the room's code: with it the strip has the crowd emote button (watchers only send there) */
  room?: string
  /** the lab's and tests' spy on what the screens write (always nothing) */
  write?: (paths: Record<string, unknown>) => Promise<void> }) {
  const order = useMemo(() => gs.seatOrder.filter(id => gs.players[id]), [gs.seatOrder, gs.players])
  const turn = followSeat(gs)
  const [seat, setSeat] = useState(turn)
  const [following, setFollowing] = useState(true)
  const [calm, setCalm] = useState(true)
  const gone = !!seat && !order.includes(seat)
  // follow the turn once the screen is calm; a seat that left the table goes to the turn's
  useEffect(() => {
    if (!turn || seat === turn) return
    if (gone || (following && calm)) setSeat(turn)
  }, [turn, seat, following, calm, gone])
  const pick = useCallback((id: string) => { setCalm(false); setSeat(id); setFollowing(id === followSeat(gs)) }, [gs])
  const shown = order.includes(seat) ? seat : turn
  const game = useMemo(() => spectatorGame(gs, shown, onLeave, write), [gs, shown, onLeave, write])
  const dark = gs.set === 'jld'
  const nameOf = (id: string) => gs.players[id]?.name ?? ''
  return (
    <div style={{ position: 'relative', height: 'var(--pg-app-h, 100dvh)', display: 'flex', flexDirection: 'column', background: dark ? night.bar : color.ink, ['--pg-outer-h' as string]: 'var(--pg-app-h, 100dvh)' } as CSSProperties}>
      <div role="group" aria-label="Watching" data-sfx-ignore="" style={{
        flex: 'none', boxSizing: 'border-box', height: `calc(${BAR}px + ${TOP})`, paddingTop: TOP, paddingLeft: 10, paddingRight: 10,
        display: 'flex', alignItems: 'center', gap: 6, background: dark ? night.bar : color.ink, color: color.newsprint,
      }}>
        <span aria-hidden style={{ flex: 'none', display: 'flex', color: color.gold }}><Icon name="eye" size={20} strokeWidth={2} /></span>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 5, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {order.map(id => {
            const on = id === shown
            const label = nameOf(id)
            return (
              <button key={id} type="button" className="pg-focus" aria-pressed={on} aria-label={`${label}${id === turn ? ', their turn' : ''}`} onClick={() => pick(id)} style={chip(on)}>
                {on ? label.slice(0, 9) : (label.trim()[0] ?? '?')}
                {id === turn && <span aria-hidden style={{ display: 'inline-block', width: 6, height: 6, borderRadius: 3, marginLeft: 5, background: on ? color.ink : color.gold, verticalAlign: 'middle' }} />}
              </button>
            )
          })}
        </div>
        {!following && <button type="button" className="pg-focus" onClick={() => { setFollowing(true); setCalm(false); setSeat(turn) }} style={{ ...chip(false), borderColor: color.gold, color: color.gold, fontSize: 13 }}>Follow</button>}
        {room && <CrowdPicker room={room} dc inline />}
        <button type="button" className="pg-focus" aria-label="Stop watching" onClick={onLeave} style={{ ...chip(false), minWidth: 32, padding: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="leave" size={18} strokeWidth={2} />
        </button>
      </div>
      {/* the table takes what is left: its height and safe areas are set here, so it fits under the strip */}
      <div style={{
        position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden',
        ['--pg-app-h' as string]: `calc(var(--pg-outer-h) - ${BAR}px - ${TOP})`,
        ['--pg-safe-top' as string]: '0px', ['--dc-safe-top' as string]: '0px',
      } as CSSProperties}>
        {gs.phase === 'playing'
          ? <DcGameScreen key={shown} game={game} spectator onCalm={setCalm} />
          : <DcEndScreen key={shown} game={game} spectator />}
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
