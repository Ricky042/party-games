// Tend's lobby in the Valley Road look (docs/design/tend-valley-road/SPEC.md group 8, decision 380): the create-or-join
// screen (the valley drawn big at 1.35 with "Tend" set in Bricolage Grotesque, then name, Start a room and the code
// field) and the waiting room (a shorter panorama, the code in six boxes, six seats with each player's colour, the
// Advanced tasks switch, three numbered steps and the host's Start the season). Presentational: Home, the lobby screen
// and the lab (/#/tend-lab, ?create) feed them, so they show on pretend data too. TendFrame is the old ledger frame,
// kept for the ?ledger look of the play screen.
import { useState, type CSSProperties, type ReactNode } from 'react'
import { useFrame } from '../lotr/frame'
import { Panorama } from './valley/scene/Panorama'
import { seatColor } from '../../utils/tend/tendPhases'
import { ROOM_CODE_CHARS } from '../../utils/roomCode'
import { FAMILY, SKY, VR, VR_FONT } from './valley/palette'
import { TEND, TEND_FONT, SAFE_TOP, SAFE_BOTTOM } from './theme'

export interface LobbySeatView { id: string; name: string; isHost: boolean; away: boolean }

export interface TendLobbyProps {
  roomCode: string
  seats: LobbySeatView[]
  maxSeats: number
  minSeats: number
  meId: string
  amHost: boolean
  advanced: boolean
  starting?: boolean
  error?: string | null
  onLeave: () => void
  onAdvanced: (on: boolean) => void
  onStart: () => void
  onWaiting?: () => void
}

/** The whole screen's frame: the field, its grid, and the room under the notch and home indicator. */
export function TendFrame({ children }: { children: ReactNode }) {
  return (
    <div style={{
      position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))',
      background: TEND.field, color: TEND.paperText, fontFamily: TEND_FONT.ui, overflow: 'hidden', boxSizing: 'border-box',
      paddingTop: SAFE_TOP, paddingBottom: SAFE_BOTTOM,
    }}>
      <div aria-hidden style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: `linear-gradient(${TEND.fieldLine} 1px, transparent 1px), linear-gradient(90deg, ${TEND.fieldLine} 1px, transparent 1px)`,
        backgroundSize: '28px 28px', opacity: 0.7,
      }} />
      <div style={{ position: 'relative', maxWidth: 480, margin: '0 auto', height: '100%', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
        {children}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- shared pieces

const SOFT = '#5C5670'
const RED_TEXT = '#A3261F'
const GREEN_EDGE = '#3F7A2A'

const lab: CSSProperties = { fontSize: 12, fontWeight: 800, letterSpacing: '.08em', textTransform: 'uppercase', color: SOFT }

/** The painted button: green (go), ink or cream, a hard shadow under it; dim when off. */
function paint(kind: 'go' | 'ink' | 'cream', off: boolean, h = 54): CSSProperties {
  const bg = { go: FAMILY.farm, ink: VR.ink, cream: VR.cream }[kind]
  const edge = { go: GREEN_EDGE, ink: '#000', cream: '#D2B892' }[kind]
  return {
    appearance: 'none', height: h, borderRadius: 14, border: `1.5px solid ${VR.ink}`, cursor: off ? 'default' : 'pointer',
    // an ink button stays ink when off (just faded), so Join reads as the dark button it is (SPEC group 8)
    background: off && kind !== 'ink' ? '#B9AFA4' : bg, color: kind === 'ink' ? VR.cream : VR.ink, fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 18,
    boxShadow: off ? 'none' : `0 4px 0 ${edge}`, opacity: off ? (kind === 'ink' ? 0.86 : 0.7) : 1, padding: '0 14px', whiteSpace: 'nowrap', boxSizing: 'border-box',
  }
}

const field: CSSProperties = {
  appearance: 'none', width: '100%', minWidth: 0, height: 50, borderRadius: 12, background: '#fff', border: `1.5px solid ${VR.ink}`, padding: '0 12px',
  fontFamily: VR_FONT.ui, fontWeight: 700, fontSize: 16, color: VR.ink, boxSizing: 'border-box', outlineColor: VR.ink,
}

/** The screen: sand, the panorama on top under a sky-coloured safe area, everything else in the phone's own px. */
function Stage({ children }: { children: ReactNode }) {
  return (
    <div className="tv-stage" style={{
      position: 'fixed', top: 'var(--pg-solo-top, 0px)', left: 0, right: 0, height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))',
      background: VR.sand, color: VR.ink, fontFamily: VR_FONT.ui, overflowX: 'hidden', overflowY: 'auto', display: 'flex', flexDirection: 'column',
    }}>
      <style>{`.tv-stage ::placeholder{color:${SOFT};opacity:1}`}</style>
      <div style={{ position: 'relative', flex: 'none', paddingTop: SAFE_TOP, background: SKY[2][0] }} />
      {children}
    </div>
  )
}

/** A round cream button on the sky (Back, Leave, Close). */
function SkyButton({ label, onClick, aria }: { label: string; onClick: () => void; aria?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={aria ?? label} style={{
      appearance: 'none', height: 44, minWidth: 44, padding: '0 14px', borderRadius: 12, background: VR.cream, border: `1.5px solid ${VR.ink}`,
      boxShadow: `0 3px 0 ${VR.ink}`, color: VR.ink, fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 15, cursor: 'pointer',
    }}>{label}</button>
  )
}

// ---------------------------------------------------------------- create or join

export interface TendCreateProps {
  name: string
  setName: (v: string) => void
  nameErr?: string | null
  codeErr?: string | null
  busy: boolean
  checking?: boolean
  onBack: () => void
  onCreate: () => void
  /** A full six-character code: Home checks the room exists, then opens Join room with the code filled. */
  onJoin: (code: string) => void
}

const cleanCode = (v: string) => v.toUpperCase().split('').filter(ch => ROOM_CODE_CHARS.includes(ch)).join('').slice(0, 6)

export function TendCreate(p: TendCreateProps) {
  const fr = useFrame()
  const [code, setCode] = useState('')
  // the valley takes what the form leaves, up to a little over half the phone (SPEC: 420 of 844; more on tall phones)
  const h = Math.round(Math.max(220, Math.min(fr.H * 0.6, fr.H - fr.st - fr.sb - 336)))
  const zoom = 1.35
  const land = 156 * (fr.W / 390) * zoom
  const big = fr.c ? 64 : 76
  const textTop = Math.max(52, Math.round((h - land - big - 26) / 2))
  const full = code.length === 6
  return (
    <Stage>
      <div style={{ position: 'relative', flex: 'none', height: h, background: SKY[2][0] }}>
        <Panorama stop="farm" round={2} season={2} height={h} zoom={zoom} />
        <div style={{ position: 'absolute', left: 10, top: 6 }}><SkyButton label="Back" onClick={p.onBack} /></div>
        <h1 style={{ position: 'absolute', left: 0, right: 0, top: textTop, margin: 0, textAlign: 'center', fontFamily: VR_FONT.display, fontWeight: 800, fontSize: big, lineHeight: 1,
          letterSpacing: '-.04em', color: VR.cream, textShadow: `0 5px 0 rgba(35,32,47,.55)` }}>Tend</h1>
        <div style={{ position: 'absolute', left: 0, right: 0, top: textTop + big + 6, textAlign: 'center', fontWeight: 700, fontSize: 14, color: VR.cream,
          textShadow: '0 2px 0 rgba(35,32,47,.5)' }}>a season in the valley · 1 to 6 players</div>
      </div>
      <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: 10, padding: `16px 14px calc(16px + ${SAFE_BOTTOM})`, boxSizing: 'border-box' }}>
        <label htmlFor="tend-name" style={lab}>Your name</label>
        <input id="tend-name" value={p.name} onChange={e => p.setName(e.target.value)} maxLength={20} placeholder="Your name" autoComplete="nickname"
          aria-invalid={!!p.nameErr} onKeyDown={e => { if (e.key === 'Enter') p.onCreate() }} style={{ ...field, borderColor: p.nameErr ? RED_TEXT : VR.ink }} />
        {p.nameErr && <div role="alert" style={{ fontSize: 13, fontWeight: 700, color: RED_TEXT, marginTop: -4 }}>{p.nameErr}</div>}
        <button type="button" disabled={p.busy} onClick={p.onCreate} style={{ ...paint('go', p.busy), marginTop: 6, width: '100%' }}>
          {p.busy ? 'Starting a room…' : 'Start a room'}
        </button>
        <label htmlFor="tend-code" style={{ ...lab, marginTop: 10 }}>Or join one</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input id="tend-code" value={code} placeholder="ROOM CODE" autoCapitalize="characters" autoComplete="off" spellCheck={false} inputMode="text"
            aria-invalid={!!p.codeErr} onChange={e => setCode(cleanCode(e.target.value))} onKeyDown={e => { if (e.key === 'Enter' && full) p.onJoin(code) }}
            style={{ ...field, flex: 1, letterSpacing: '.3em', fontFamily: VR_FONT.display, fontWeight: 800, borderColor: p.codeErr ? RED_TEXT : VR.ink }} />
          <button type="button" disabled={!full || p.checking} onClick={() => p.onJoin(code)} style={{ ...paint('ink', !full || !!p.checking, 50), width: 110, flex: 'none' }}>
            {p.checking ? '…' : 'Join'}
          </button>
        </div>
        {p.codeErr && <div role="alert" style={{ fontSize: 13, fontWeight: 700, color: RED_TEXT, marginTop: -4 }}>{p.codeErr}</div>}
        <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.3, marginTop: 4 }}>Each player uses their own phone. No bots.</div>
      </div>
    </Stage>
  )
}

// ---------------------------------------------------------------- waiting room

const STEPS = ['Neighbors, then choose 2 tasks', 'Work your sheets', 'Score at rounds 6, 10 and 12']

function Seat({ seat, i, me }: { seat: LobbySeatView | null; i: number; me: boolean }) {
  if (!seat) {
    return (
      <div style={{ height: '100%', borderRadius: 12, border: `1.5px dashed ${VR.ink}`, display: 'flex', alignItems: 'center', padding: '0 12px', boxSizing: 'border-box',
        color: SOFT, fontWeight: 700, fontSize: 13 }}>Open seat</div>
    )
  }
  const sub = seat.away ? 'away' : [seat.isHost && 'host', me && 'you'].filter(Boolean).join(' · ') || 'ready'
  return (
    <div style={{ height: '100%', borderRadius: 12, background: '#fff', border: `1.5px solid ${VR.ink}`, display: 'flex', alignItems: 'center', gap: 8, padding: '0 9px',
      boxSizing: 'border-box', minWidth: 0, opacity: seat.away ? 0.6 : 1, boxShadow: me ? `0 3px 0 ${VR.ink}` : 'none' }}>
      <i aria-hidden style={{ width: 30, height: 30, borderRadius: '50%', background: seatColor(i), border: `2px solid ${VR.ink}`, boxSizing: 'border-box', flex: 'none' }} />
      <span style={{ minWidth: 0, lineHeight: 1.15 }}>
        <span style={{ display: 'block', fontFamily: VR_FONT.display, fontWeight: 800, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{seat.name}</span>
        <small style={{ display: 'block', fontSize: 12, fontWeight: 600, color: SOFT }}>{sub}</small>
      </span>
    </div>
  )
}

export function TendLobby(p: TendLobbyProps) {
  const fr = useFrame()
  const enough = p.seats.length >= p.minSeats
  const panoH = fr.H >= 900 ? 196 : fr.H >= 800 ? 164 : fr.H >= 730 ? 132 : 96
  const rows = Math.ceil(p.maxSeats / 2)
  const seatH = fr.c ? 48 : 58
  const box = Math.min(52, Math.floor((Math.min(fr.W, 480) - 28 - 25) / 6))
  const players = p.minSeats === 1 ? `1 to ${p.maxSeats} players` : `${p.minSeats} to ${p.maxSeats} players`
  return (
    <Stage>
      <div style={{ position: 'relative', flex: 'none', height: panoH, background: SKY[2][0] }}>
        <Panorama stop="farm" round={1} season={2} height={panoH} />
        <div style={{ position: 'absolute', left: 10, top: 6, padding: fr.c ? '5px 10px' : '6px 12px', borderRadius: 11, background: VR.ink, color: VR.cream, lineHeight: 1.12 }}>
          <div style={{ fontFamily: VR_FONT.display, fontWeight: 800, fontSize: fr.c ? 15 : 17 }}>Tend</div>
          <div style={{ fontSize: 12, fontWeight: 600 }}>waiting for players · {players}</div>
        </div>
        <div style={{ position: 'absolute', right: 10, top: 6 }}>
          <SkyButton label={p.amHost ? 'Close' : 'Leave'} aria={p.amHost ? 'Close room' : 'Leave room'} onClick={p.onLeave} />
        </div>
      </div>

      <div style={{ flex: '1 0 auto', display: 'flex', flexDirection: 'column', gap: fr.c ? 8 : 10, padding: '12px 14px 0', width: '100%', maxWidth: 480, margin: '0 auto', boxSizing: 'border-box' }}>
        <div style={{ ...lab, textAlign: 'center' }}>Room code · say it aloud</div>
        <div role="img" aria-label={`Room code ${p.roomCode.split('').join(' ')}`} style={{ display: 'flex', gap: 5, justifyContent: 'center' }}>
          {p.roomCode.split('').map((c, i) => (
            <span key={i} style={{ width: box, height: Math.round(box * (fr.c ? 1.1 : 1.22)), borderRadius: 9, background: '#fff', border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`,
              display: 'grid', placeItems: 'center', fontFamily: VR_FONT.display, fontWeight: 800, fontSize: Math.round(box * 0.6), lineHeight: 1 }}>{c}</span>
          ))}
        </div>

        <div style={{ ...lab, display: 'flex', justifyContent: 'space-between', marginTop: fr.c ? 2 : 6 }}>
          <span>Seats · {p.seats.length} of {p.maxSeats}</span>
          {!enough && <span>needs {p.minSeats}+</span>}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: `repeat(${rows}, minmax(${seatH}px, 1fr))`, gap: 8, flex: '100 1 auto', maxHeight: rows * 92 + (rows - 1) * 8 }}>
          {Array.from({ length: p.maxSeats }, (_, i) => {
            const s = p.seats[i] ?? null
            return <Seat key={s?.id ?? `open${i}`} seat={s} i={i} me={!!s && s.id === p.meId} />
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: 12, background: '#fff', border: `1.5px solid ${VR.ink}`, padding: '4px 6px 4px 12px', boxSizing: 'border-box' }}>
          <span style={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
            <span style={{ display: 'block', fontWeight: 800, fontSize: 15 }}>Advanced tasks</span>
            <small style={{ display: 'block', fontSize: 12, fontWeight: 500, color: SOFT }}>
              {p.advanced ? 'the harder task cards join the deck' : 'only the basic task cards are dealt'}{!p.amHost && ' · the host sets it'}
            </small>
          </span>
          <button type="button" role="switch" aria-checked={p.advanced} aria-label="Advanced tasks" disabled={!p.amHost} onClick={() => p.onAdvanced(!p.advanced)}
            style={{ appearance: 'none', flex: 'none', width: 64, height: 44, padding: 0, border: 0, background: 'none', display: 'grid', placeItems: 'center', cursor: p.amHost ? 'pointer' : 'default', opacity: p.amHost ? 1 : 0.6 }}>
            <span style={{ position: 'relative', width: 54, height: 30, borderRadius: 15, background: p.advanced ? FAMILY.farm : '#D9CFC2', border: `1.5px solid ${VR.ink}`, boxSizing: 'border-box' }}>
              <span style={{ position: 'absolute', top: 2, left: p.advanced ? 26 : 2, width: 23, height: 23, borderRadius: '50%', background: VR.cream, border: `1.5px solid ${VR.ink}`, boxSizing: 'border-box', transition: 'left .15s' }} />
            </span>
          </button>
        </div>

        {/* the steps sit just over Start: the spare height goes above them, not in a gap over the button */}
        <div style={{ flex: '1 0 0' }} />
        <ol style={{ display: 'flex', gap: 6, margin: 0, padding: 0, listStyle: 'none', fontSize: 12, fontWeight: 700, lineHeight: 1.2 }}>
          {STEPS.map((s, i) => <li key={s} style={{ flex: 1, borderTop: `3px solid ${VR.ink}`, paddingTop: 5 }}>{i + 1}. {s}</li>)}
        </ol>
      </div>

      <div style={{ position: 'sticky', bottom: 0, flex: 'none', width: '100%', maxWidth: 480, margin: '0 auto', boxSizing: 'border-box', padding: `10px 14px calc(14px + ${SAFE_BOTTOM})`, background: VR.sand }}>
        {p.error && <div role="alert" style={{ fontSize: 13, fontWeight: 700, color: RED_TEXT, marginBottom: 6 }}>{p.error}</div>}
        {p.amHost ? (
          <button type="button" disabled={!enough || p.starting} onClick={enough ? p.onStart : p.onWaiting} style={{ ...paint('go', !enough || !!p.starting, 56), width: '100%' }}>
            {p.starting ? 'Starting…' : enough ? 'Start the season' : `Waiting for players (${p.seats.length}/${p.minSeats})`}
          </button>
        ) : (
          <div style={{ minHeight: 56, display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 14, color: SOFT, textAlign: 'center' }}>Waiting for the host to start…</div>
        )}
      </div>
    </Stage>
  )
}
