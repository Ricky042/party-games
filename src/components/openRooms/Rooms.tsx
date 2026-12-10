// Home's side of Open rooms (final_A/open-rooms SPEC, frames in "Open Rooms v2.html"): the pill on the place card's
// helper line, the room tickets, and the Open rooms screen with its live arrivals and departures.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { C, T, TABLETOP } from '../../design/tokens'
import { Icon } from '../../design/icons'
import { getGame, flavorForBotc } from '../../design/games'
import type { GameFlavor } from '../../design/games'
import { TICKET_PART, ticketBodyPath, ticketFoldPath } from '../../design/tabletop'
import { IconButton, PrimaryButton, Screen, Toast, HangingLamp } from '../../design/components'
import { LEFT_LINE, listable, openedAgo, roomOrder, playingText, seatsText } from '../../utils/openRooms'
import type { LeftReason, ListedRoom } from '../../utils/openRooms'
import { whyDead, whyLeft } from '../../hooks/openRoomsStore'
import { checkWatchable } from '../../hooks/spectateStore'

const SCRIPT_NAME: Record<string, string> = { troubleBrewing: 'Trouble Brewing', badMoonRising: 'Bad Moon Rising' }

/** The game a listed room is for (Prey has its own lamp and name). */
export function flavorOf(r: ListedRoom): GameFlavor | undefined {
  return r.game === 'botc' ? flavorForBotc(r.script) : getGame(r.game)
}
/** Clocktower's script by name ("Trouble Brewing"), or '' (Prey is named as the game). */
export const scriptOf = (r: ListedRoom): string => (r.game === 'botc' && r.script ? SCRIPT_NAME[r.script] ?? '' : '')
const initial = (name: string) => (name.trim()[0] ?? '?').toUpperCase()

// ── Home: the pill ──────────────────────────────────────────────────────────

/** Up to three host tokens, 20 round, newest first, overlapping 6. */
function MiniTokens({ rooms }: { rooms: ListedRoom[] }) {
  const newest = rooms[0]?.code
  const prev = useRef(newest)
  const changed = prev.current !== undefined && prev.current !== newest
  useEffect(() => { prev.current = newest }, [newest])
  return (
    <span key={newest} style={{ display: 'flex', flex: 'none' }}>
      {rooms.slice(0, 3).map((r, i) => (
        <span key={r.code} className={changed ? (i === 0 ? 'pg-or-token-new' : 'pg-or-token-shift') : undefined} style={{
          width: 20, height: 20, borderRadius: '50%', background: flavorOf(r)?.lamp.wood ?? TABLETOP.codeBox, boxShadow: `0 0 0 2px ${TABLETOP.codeBox}`,
          marginLeft: i ? -6 : 0, zIndex: 3 - i, position: 'relative', display: 'grid', placeItems: 'center', ...T.token, fontSize: 11, fontWeight: 700, color: C.chalk,
        }}>{initial(r.host)}</span>
      ))}
    </span>
  )
}

/** The count: the old number slides up and out, the new one in from below. */
function Count({ n }: { n: number }) {
  const [shown, setShown] = useState({ n, old: null as number | null })
  if (shown.n !== n) setShown({ n, old: shown.n })
  useEffect(() => {
    if (shown.old === null) return
    const t = window.setTimeout(() => setShown(s => ({ ...s, old: null })), 260)
    return () => window.clearTimeout(t)
  }, [shown.old])
  const text = (k: number) => (k ? `${k} listed` : 'Listed rooms')
  return (
    <span style={{ position: 'relative', display: 'inline-grid', overflow: 'hidden' }}>
      <span key={`n${shown.n}`} className={shown.old !== null ? 'pg-or-count-in' : undefined} style={{ gridArea: '1 / 1', ...T.small, fontWeight: 600, color: C.chalk, whiteSpace: 'nowrap' }}>{text(shown.n)}</span>
      {shown.old !== null && <span key={`o${shown.old}`} aria-hidden className="pg-or-count-out" style={{ gridArea: '1 / 1', ...T.small, fontWeight: 600, color: C.chalk, whiteSpace: 'nowrap' }}>{text(shown.old)}</span>}
    </span>
  )
}

/** Home's helper line: "Your host can read it out." and the Open rooms pill (28 high, a 44 tap area). Always there. */
export function OpenRoomsLink({ rooms, onOpen }: { rooms: ListedRoom[]; onOpen: () => void }) {
  // every listed room counts, a watch-only one too
  const list = rooms
  const n = list.length
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: '100%' }}>
      <span style={{ ...T.small, color: C.smoke, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Your host can read it out.</span>
      <button type="button" className="pg-focus" onClick={onOpen} aria-label={n ? `Listed rooms, ${n} listed` : 'Listed rooms, none'}
        style={{ position: 'relative', flex: 'none', border: 0, padding: 0, background: 'none', color: C.chalk, cursor: 'pointer', height: 44, margin: '-13px -6px -13px 0', display: 'flex', alignItems: 'center', touchAction: 'manipulation' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: n ? '0 4px' : '0 4px 0 10px', borderRadius: 14, background: TABLETOP.codeBox, boxShadow: `0 2px 0 ${TABLETOP.woodUnder}` }}>
          {n ? <MiniTokens rooms={list} /> : null}
          <Count n={n} />
          <Icon name="chevron" size={16} strokeWidth={2.2} />
        </span>
      </button>
    </div>
  )
}

// ── The ticket ──────────────────────────────────────────────────────────────

const STUB = 60, BODY = 72
const { fold: FOLD } = TICKET_PART

/** One open room: the place card's shape (fold, side notches), a stub in the game's colour with the host's token,
 *  torn off at a perforation. `leaving`: the reason it's going, in its game's night colour, count struck.
 *  A started room (`r.live`) reads "In play" and offers Watch where the seat count was. */
export function RoomTicket({ r, w, now, leaving, onTap }: { r: ListedRoom; w: number; now: number; leaving?: LeftReason | null; onTap?: () => void }) {
  const g = flavorOf(r)
  const l = g?.lamp
  const clip = `pg-or-clip-${r.code}`
  const script = scriptOf(r)
  const priv = !!r.watchOnly && !r.live
  const live = !!r.live || priv
  const sub = leaving ? LEFT_LINE[leaving] : priv ? 'Private · getting ready' : `${live ? 'In play · ' : script ? `${script} · ` : ''}${r.host}’s room`
  const seats = priv ? seatsText(r.players) : live ? playingText(r.players) : seatsText(r.players, r.max)
  const display: CSSProperties = l?.display === 'cinzel'
    ? { fontFamily: "'Cinzel', Georgia, serif", fontWeight: 600, fontSize: 17, lineHeight: '24px' }
    : { ...T.heading, fontWeight: 600, fontSize: 19, lineHeight: '24px' }
  const night = l?.night ?? TABLETOP.wall, raised = l?.raised ?? TABLETOP.codeBox
  return (
    <button type="button" className={`pg-focus pg-or-ticket${leaving ? ' pg-or-leaving' : ''}`} onClick={leaving ? undefined : onTap} disabled={!!leaving}
      aria-label={`${g?.shortName ?? r.game}${script ? `, ${script}` : ''}, ${r.host}’s room, ${priv ? `private, ${seats}` : live ? `in play, ${seats}` : `${seats}, listed ${openedAgo(r.at, now)}`}${leaving ? `. ${LEFT_LINE[leaving]}` : live ? (r.watchOnly ? '. Watch only' : '. Watch') : ''}`}
      style={{ position: 'relative', display: 'block', width: w, height: FOLD + BODY, flex: 'none', padding: 0, border: 0, background: 'none', textAlign: 'left', color: C.chalk,
        filter: leaving ? 'none' : 'drop-shadow(0 6px 8px rgba(10,8,6,.5))', cursor: leaving ? 'default' : 'pointer', touchAction: 'manipulation' }}>
      <svg aria-hidden width={w} height={FOLD + BODY} style={{ position: 'absolute', inset: 0 }}>
        <defs><clipPath id={clip}><path d={ticketBodyPath(w, BODY)} transform={`translate(0 ${FOLD})`} /></clipPath></defs>
        <path d={ticketFoldPath(w)} fill={leaving ? night : TABLETOP.ticketFold} />
        <path d={ticketBodyPath(w, BODY)} transform={`translate(0 ${FOLD})`} fill={leaving ? night : TABLETOP.ticket} stroke={leaving ? raised : 'none'} strokeWidth="2" />
        <g clipPath={`url(#${clip})`}>
          <rect x="0" y={FOLD} width={STUB} height={BODY} fill={leaving ? night : raised} />
          <line x1={STUB} y1={FOLD + 6} x2={STUB} y2={FOLD + BODY - 6} stroke={leaving ? raised : TABLETOP.wall} strokeWidth="2" strokeDasharray="3 4" />
        </g>
      </svg>
      <span style={{ position: 'absolute', left: 0, top: FOLD, width: STUB, height: BODY, display: 'grid', placeItems: 'center' }}>
        <span style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', ...T.lead, fontSize: 17,
          background: leaving ? 'transparent' : l?.wood, boxShadow: leaving ? `inset 0 0 0 2px ${raised}` : `0 2px 0 ${night}`, color: leaving ? C.smoke : C.chalk }}>{initial(r.host)}</span>
      </span>
      <span style={{ position: 'absolute', left: STUB + 14, right: 14, top: FOLD, height: BODY, display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            {g && <Icon name={g.emblem} size={18} color={leaving ? C.smoke : l?.accent} strokeWidth={1.8} style={{ flex: 'none' }} />}
            <span style={{ ...display, color: C.chalk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{g?.shortName ?? r.game}</span>
          </span>
          <span style={{ ...T.small, color: leaving ? C.chalk : l?.accent, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</span>
        </span>
        <span style={{ flex: 'none', textAlign: 'right', display: 'flex', flexDirection: 'column' }}>
          {live && !leaving ? (
            <span style={{ ...T.label, fontWeight: 640, lineHeight: '24px', color: C.chalk, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 5 }}>
              <Icon name="eye" size={17} strokeWidth={2} color={l?.accent} />{r.watchOnly ? 'Watch only' : 'Watch'}
            </span>
          ) : <span style={{ ...T.label, fontWeight: 640, lineHeight: '24px', color: leaving ? C.smoke : C.chalk, textDecoration: leaving ? 'line-through' : 'none' }}>{seats}</span>}
          <span style={{ ...T.small, color: C.smoke }}>{live ? (leaving ? '' : seats) : openedAgo(r.at, now)}</span>
        </span>
      </span>
    </button>
  )
}

/** None open: an empty ticket outline, dashed, body 150. */
function EmptyTicket({ w }: { w: number }) {
  const bh = 150
  return (
    <div style={{ position: 'relative', width: w, height: FOLD + bh }}>
      <svg aria-hidden width={w} height={FOLD + bh} style={{ position: 'absolute', inset: 0 }}>
        <path d={`M${TICKET_PART.foldInset} 1H${w - TICKET_PART.foldInset}L${w - 1} ${FOLD}H1Z`} fill="none" stroke={C.smoke} strokeOpacity=".35" strokeWidth="2" strokeDasharray="5 5" />
        <path d={ticketBodyPath(w - 2, bh - 2)} transform={`translate(1 ${FOLD + 1})`} fill="none" stroke={C.smoke} strokeOpacity=".5" strokeWidth="2" strokeDasharray="5 5" />
      </svg>
      <div style={{ position: 'absolute', left: 28, right: 28, top: FOLD, height: bh, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: 8 }}>
        <h2 style={{ ...T.heading, margin: 0, color: C.chalk }}>No listed rooms</h2>
        <p style={{ ...T.body, margin: 0, color: C.smoke, textWrap: 'pretty' } as CSSProperties}>When a host lists their lobby, its ticket appears here by itself.</p>
      </div>
    </div>
  )
}

// ── The screen ──────────────────────────────────────────────────────────────

type Row = { r: ListedRoom; state: 'in' | 'arriving' | 'leaving' | 'collapsing'; why?: LeftReason }
const HOLD = 180 + 1200, COLLAPSE = 260

/** The rows on screen: the rooms to join and the started ones to watch, plus those leaving (shown with the reason, then collapsed). */
function useRows(rooms: ListedRoom[]) {
  const [rows, setRows] = useState<Row[]>(() => listable(rooms).map(r => ({ r, state: 'in' })))
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(t => window.clearTimeout(t)), [])

  const leave = (code: string, why: LeftReason) => {
    setRows(rs => rs.map(x => (x.r.code === code && x.state !== 'collapsing' ? { ...x, state: 'leaving', why } : x)))
    timers.current.push(window.setTimeout(() => setRows(rs => rs.map(x => (x.r.code === code && x.state === 'leaving' ? { ...x, state: 'collapsing' } : x))), HOLD))
    timers.current.push(window.setTimeout(() => setRows(rs => rs.filter(x => !(x.r.code === code && x.state === 'collapsing'))), HOLD + COLLAPSE))
  }

  useEffect(() => {
    const live = new Map(listable(rooms).map(r => [r.code, r]))
    const all = new Map(rooms.map(r => [r.code, r]))
    const gone: ListedRoom[] = []
    setRows(rs => {
      const next: Row[] = []
      for (const x of rs) {
        const now = live.get(x.r.code)
        if (now) next.push(x.state === 'leaving' || x.state === 'collapsing' ? { r: now, state: 'in' } : { ...x, r: now })
        else { next.push(x); if (x.state === 'in' || x.state === 'arriving') gone.push(x.r) }
      }
      for (const r of live.values()) if (!rs.some(x => x.r.code === r.code)) next.push({ r, state: 'arriving' })
      return next.sort((a, b) => roomOrder(a.r, b.r))
    })
    for (const r of gone) {
      if (all.get(r.code)?.full) leave(r.code, 'filled')
      else if (r.live) leave(r.code, 'unlisted')
      else { leave(r.code, 'unlisted'); void whyLeft(r.code).then(why => { if (why !== 'unlisted') setRows(rs => rs.map(x => (x.r.code === r.code && x.state === 'leaving' ? { ...x, why } : x))) }) }
    }
  }, [rooms])
  return { rows, leave }
}

const TOAST_TITLE: Record<LeftReason, (host: string) => string> = {
  filled: h => `${h}’s room just filled`,
  started: h => `${h}’s room just started`,
  unlisted: h => `${h}’s room is no longer listed`,
}

/** Open rooms: the wall and the corner lamp (as Join), the header with the count, newest first, no grouping. */
export function OpenRoomsView({ rooms, width, onBack, onPick, onEnterCode, onWatch }: {
  rooms: ListedRoom[]; width: number; onBack: () => void; onPick: (r: ListedRoom) => void; onEnterCode: () => void
  /** a started room's ticket was tapped and it can be watched */
  onWatch: (r: ListedRoom) => void
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 30_000); return () => window.clearInterval(t) }, [])
  const { rows, leave } = useRows(rooms)
  const [toast, setToast] = useState<{ title: string; key: number } | null>(null)
  const checking = useRef(false)
  const shown = rows.filter(x => x.state === 'in' || x.state === 'arriving')
  const count = shown.filter(x => !x.r.live && !x.r.watchOnly).length
  const inPlay = shown.length - count
  const empty = rows.length === 0
  // the crossfade between the list and none open plays only on a change, not on arrival
  const [first] = useState(empty)
  const changedOnce = useRef(false)
  if (empty !== first) changedOnce.current = true
  const tw = width - 24

  async function tap(r: ListedRoom) {
    if (checking.current) return
    checking.current = true
    if (r.live || r.watchOnly) {
      // a started or private room: watch it, unless it has closed, or had watching turned off since (a lobby can be watched)
      const can = await checkWatchable(r.code)
      checking.current = false
      if (can === 'ok' || can === 'lobby' || can === null) { onWatch(r); return }
      leave(r.code, 'unlisted')
      setToast({ title: TOAST_TITLE.unlisted(r.host), key: Date.now() })
      return
    }
    const why = await whyDead(r.code, r.max)
    checking.current = false
    if (!why) { onPick(r); return }
    leave(r.code, why)
    setToast({ title: TOAST_TITLE[why](r.host), key: Date.now() })
  }

  return (
    <Screen fixedHeight style={{ background: TABLETOP.wall, zIndex: 1, overflow: 'hidden' }}>
      <HangingLamp y={0} style={{ right: 18 }} />
      <div aria-hidden style={{ position: 'absolute', right: -60, top: 30, width: 260, height: 220, background: 'radial-gradient(closest-side, rgba(255,204,130,.12), rgba(255,204,130,0))', pointerEvents: 'none' }} />
      <div style={{ height: 52, flex: 'none', display: 'flex', alignItems: 'center', gap: 4, padding: '0 118px 0 4px', position: 'relative', zIndex: 2 }}>
        <IconButton icon="back" label="Back" onClick={onBack} />
        <h1 style={{ ...T.heading, color: C.chalk, margin: 0, flex: 1 }}>Listed rooms</h1>
        <span role="status" style={{ ...T.label, color: C.smoke }}>{`${shown.length} listed`}</span>
      </div>
      {empty ? (
        <div key="none" className={changedOnce.current ? 'pg-or-fade' : undefined} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', position: 'relative', zIndex: 1 }}>
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 12px' }}><EmptyTicket w={tw} /></div>
          <div style={{ flex: 'none', padding: '12px 16px', paddingBottom: 'calc(20px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))' }}>
            <PrimaryButton label="Enter a room code" onClick={onEnterCode} />
          </div>
        </div>
      ) : (
        <div key="list" className={changedOnce.current ? 'pg-or-fade' : undefined} style={{
          flex: 1, minHeight: 0, overflowY: 'auto', padding: '8px 12px 0', display: 'flex', flexDirection: 'column', gap: 10, position: 'relative', zIndex: 1,
          paddingBottom: 'calc(24px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))',
        }}>
          {rows.map(x => (
            <div key={x.r.code} className={x.state === 'arriving' ? 'pg-or-arrive' : x.state === 'collapsing' ? 'pg-or-collapse' : undefined} style={{ flex: 'none' }}>
              <RoomTicket r={x.r} w={tw} now={now} leaving={x.state === 'leaving' || x.state === 'collapsing' ? x.why : null} onTap={() => void tap(x.r)} />
            </div>
          ))}
          <p style={{ ...T.small, color: C.smoke, textAlign: 'center', margin: '6px 0 0', textWrap: 'pretty' } as CSSProperties}>
            {inPlay ? (count ? 'Open rooms first. Tap one to join, or any other to watch.' : 'Tap a room to watch it. Open rooms appear here by themselves.')
              : count === 1 ? 'Only one room is open. New ones appear here by themselves.' : 'Newest first. Tap one to join.'}
          </p>
        </div>
      )}
      {toast && (
        <div style={{ position: 'absolute', left: 12, right: 12, bottom: 'calc(20px + var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)))', zIndex: 5, display: 'flex', justifyContent: 'center' }}>
          <Toast key={toast.key} message={toast.title} detail="Pick another, or ask a host for a code." icon="alert" onDone={() => setToast(null)} />
        </div>
      )}
    </Screen>
  )
}
