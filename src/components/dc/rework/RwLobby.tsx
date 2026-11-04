// The Rework's lobby (design_handoff_rework screens 01–02): the 80s masthead, the room code to read out, six seats
// sharing the height, Leave and START · N PLAYERS (a guest: "Waiting for Sam to start"). No set choice.
import { useLayoutEffect, useRef, useState } from 'react'
import type React from 'react'
import { DcFrame } from '../Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../BottomBar'
import { viewW } from '../../../design/simulate'
import { rw, rwFont, disp, body } from './theme'
import { SeatDisc, WHEEL, Wheel } from './parts'
import { RwLabel, isShort } from './RwViews'
import { ListedChip, ListingRow } from '../../openRooms/Listing'
import type { ListingSkin } from '../../openRooms/Listing'

/** Open rooms in the Direct Edition's paper and ink (the chip on white, the switch row on the page). */
const RW_LISTING: ListingSkin = { font: rwFont.body, surface: rw.white, under: rw.ink, ink: rw.ink, accent: rw.cobalt }

export interface LobbySeat { id: string; name: string; you: boolean; host: boolean; away: boolean }

/** The masthead: corner box (the wheel, all lit), A SUPERHERO DECK-BUILDER, THE REWORK, the price box. */
export function Masthead() {
  return (
    <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', height: 56, margin: '0 -12px', background: rw.cobaltDeep, borderBottom: '3px solid ' + rw.ink, color: rw.card }}>
      <div style={{ flex: 'none', width: 56, background: rw.card, borderRight: '3px solid ' + rw.ink, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Wheel lit={WHEEL} size={46} light /></div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: '0 12px', gap: 2 }}>
        <small style={{ ...body(11, 700, { lineHeight: 1 }), letterSpacing: '.14em', color: rw.chrome, whiteSpace: 'nowrap' }}>A SUPERHERO DECK-BUILDER</small>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <b style={{ ...disp(30, { lineHeight: 0.9, letterSpacing: '.01em' }), color: rw.gold, WebkitTextStroke: '1.2px ' + rw.ink, textShadow: '2px 2px 0 ' + rw.ink, paintOrder: 'stroke fill', whiteSpace: 'nowrap' } as React.CSSProperties}>The Rework</b>
          {/* Open rooms: the Listed chip after the lobby's name (nothing outside a listed lobby) */}
          <ListedChip skin={RW_LISTING} />
        </span>
      </div>
      <div style={{ flex: 'none', alignSelf: 'center', marginRight: 12, background: rw.white, color: rw.ink, border: '2px solid ' + rw.ink, padding: '4px 7px', fontFamily: "'Barlow Condensed', system-ui", fontWeight: 800, fontSize: 13, lineHeight: 1, textAlign: 'center', transform: 'rotate(3deg)' }}>2–6<br />PLAYERS</div>
    </div>
  )
}

/** The room code, as big as drawn (86; 96 at 430, 64 at 667), smaller when a wide code doesn't fit. */
function FitCode({ code, size }: { code: string; size: number }) {
  const box = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLSpanElement>(null)
  const [s, setS] = useState(size)
  useLayoutEffect(() => {
    const fit = () => {
      const b = box.current, t = text.current
      if (!b || !t) return
      const at = t.getBoundingClientRect().width * size / parseFloat(getComputedStyle(t).fontSize)
      setS(Math.min(size, Math.floor(size * b.clientWidth / at)))
    }
    fit()
    void document.fonts?.ready.then(fit)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [code, size])
  return (
    <div ref={box} style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'center', ...disp(s, { letterSpacing: '.12em' }), whiteSpace: 'nowrap', minHeight: size }}>
      <span ref={text} style={{ paddingLeft: '.12em' }}>{code}</span>
    </div>
  )
}

export function RwLobbyView({ code, seats, max, host, hostName, onLeave, onStart, error }: {
  code: string; seats: LobbySeat[]; max: number; host: boolean; hostName: string; onLeave: () => void; onStart?: () => void; error?: string
}) {
  const short = isShort()
  const big = short ? 64 : viewW() >= 430 ? 96 : 86
  return (
    <DcFrame style={{ paddingTop: short ? 20 : 'max(47px, calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 0px))' }}>
      <Masthead />
      <div style={{ flex: 'none', background: rw.white, color: rw.ink, border: '2.5px solid ' + rw.ink, boxShadow: '4px 4px 0 ' + rw.ink, transform: 'rotate(-1deg)', padding: short ? '8px 12px' : '12px 14px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
        <span style={{ ...body(12, 700, { lineHeight: 1 }), letterSpacing: '.12em' }}>ROOM CODE · READ IT OUT</span>
        <FitCode code={code} size={big} />
        <span style={{ ...body(12, 600), color: rw.muted, whiteSpace: 'nowrap' }}>Friends join from Home › Join a room</span>
      </div>
      <RwLabel note="Each drafts 2 Backstories at Start">At the table · {seats.length} of {max}</RwLabel>
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {Array.from({ length: max }, (_, i) => {
          const s = seats[i]
          if (!s) {
            return (
              <div key={'open' + i} style={{ flex: '1 1 0', minHeight: 40, maxHeight: 62, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px', border: '2px dashed ' + rw.muted, borderRadius: 6, color: rw.muted, ...body(13, 600, { lineHeight: 1.2 }) }}>
                <span style={{ width: short ? 30 : 38, height: short ? 30 : 38, borderRadius: '50%', border: '2px dashed ' + rw.muted, flex: 'none', boxSizing: 'border-box' }} />
                Seat {i + 1} is open · share the code
              </div>
            )
          }
          const status = s.you && s.host ? 'Host · you' : s.host ? 'Host' : s.away ? 'Away' : 'Ready'
          return (
            <div key={s.id} style={{ flex: '1 1 0', minHeight: 40, maxHeight: 62, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px', border: '2px ' + (s.away ? 'dashed' : 'solid') + ' ' + rw.ink, borderRadius: 6, background: rw.card, boxShadow: '2px 2px 0 ' + rw.ink }}>
              <SeatDisc seat={i} initial={s.name[0]?.toUpperCase() ?? '?'} you={s.you} size={short ? 30 : 38} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <b style={{ ...disp(short ? 18 : 21), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.you ? 'You' : s.name}</b>
                <span style={{ ...body(12, 600), color: rw.muted }}>{status}</span>
              </div>
              <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', height: 26, padding: '0 9px', border: '2.5px ' + (s.away && !s.host ? 'dashed' : 'solid') + ' ' + rw.ink, borderRadius: 16, ...disp(13),
                background: s.host ? rw.ink : rw.card, color: s.host ? rw.card : rw.ink }}>{s.host ? 'Host' : s.away ? 'Away' : 'Ready'}</span>
            </div>
          )
        })}
      </div>
      <ListingRow skin={RW_LISTING} style={{ flex: 'none', minHeight: 56 }} />
      {error ? <div role="alert" style={{ flex: 'none', ...body(13, 700), color: rw.stamp }}>{error}</div> : null}
      <BottomBar>
        <SecondaryButton onPress={onLeave}>Leave</SecondaryButton>
        {host ? (seats.length >= 2 && onStart ? <PrimaryButton onPress={onStart}><span style={disp(23)}>Start · {seats.length} players</span></PrimaryButton>
          : <WaitingButton><span style={body(15, 700)}>Waiting for players · 2 or more</span></WaitingButton>)
          : <WaitingButton><span style={body(15, 700)}>Waiting for {hostName} to start</span></WaitingButton>}
      </BottomBar>
    </DcFrame>
  )
}
