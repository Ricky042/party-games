// Tend's lobby, "the farm ledger": the room code printed in ruled boxes on a ledger sheet, six plots that fill as people
// sit down (a fenced, tilled square with the player's name), the Advanced tasks switch and a three-step "how a round
// goes" strip. Presentational: the screen and the lab (/#/tend-lab) both feed it, so it shows on pretend data too.
import type { CSSProperties, ReactNode } from 'react'
import { Icon } from '../../design/icons'
import { viewH } from '../../design/simulate'
import { TEND, TEND_FONT, HAND_VARIATION, SAFE_TOP, SAFE_BOTTOM } from './theme'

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

const label: CSSProperties = { fontSize: 11, fontWeight: 800, letterSpacing: '.14em', textTransform: 'uppercase' }

const STEPS = [
  { n: '1', head: 'Choose', body: 'Pick two of the five task cards.' },
  { n: '2', head: 'Mark', body: 'Cross out boxes on your farm and cargo sheets.' },
  { n: '3', head: 'Finish', body: 'Everyone done? The host turns the round.' },
]

function Plot({ seat, me, compact }: { seat: LobbySeatView | null; me: boolean; compact: boolean }) {
  if (!seat) {
    return (
      <div style={{ minHeight: 0, height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 8,
        border: `2px dashed ${TEND.paperRule}`, color: TEND.inkSoft, fontSize: 13, fontWeight: 600, boxSizing: 'border-box' }}>
        Open plot
      </div>
    )
  }
  return (
    <div style={{
      position: 'relative', minHeight: 0, height: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: compact ? '0 8px' : '0 10px', borderRadius: 8,
      boxSizing: 'border-box', border: `2px solid ${TEND.leafDeep}`, opacity: seat.away ? 0.55 : 1,
      background: `repeating-linear-gradient(0deg, rgba(183,159,107,.30) 0 2px, transparent 2px 7px), ${TEND.paperShade}`,
    }}>
      <span aria-hidden style={{ flex: 'none', display: 'grid', placeItems: 'center', width: 30, height: 30, borderRadius: 6, background: TEND.leaf, color: TEND.paper }}>
        <Icon name="tend" size={20} />
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: TEND_FONT.hand, fontVariationSettings: HAND_VARIATION, fontWeight: 700, fontSize: 16, color: TEND.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{seat.name}</div>
        <div style={{ display: 'flex', gap: 4, marginTop: 2, flexWrap: 'wrap' }}>
          {me && <span style={{ fontSize: 10.5, fontWeight: 800, lineHeight: '14px', padding: '0 6px', borderRadius: 999, background: TEND.you, color: TEND.ink, boxShadow: `inset 0 -2px 0 ${TEND.youEdge}` }}>You</span>}
          {seat.isHost && <span style={{ fontSize: 10.5, fontWeight: 800, lineHeight: '14px', padding: '0 6px', borderRadius: 999, background: TEND.leafDeep, color: TEND.paper }}>Host</span>}
          {seat.away && <span style={{ fontSize: 10.5, fontWeight: 800, lineHeight: '14px', padding: '0 6px', borderRadius: 999, border: `1px solid ${TEND.inkSoft}`, color: TEND.inkSoft }}>Away</span>}
        </div>
      </div>
    </div>
  )
}

export function TendLobby(p: TendLobbyProps) {
  const enough = p.seats.length >= p.minSeats
  const tall = viewH() >= 740
  const compact = viewH() < 700
  const rows = Math.ceil(p.maxSeats / 2)
  return (
    <TendFrame>
      {/* top bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', flex: 'none' }}>
        <button type="button" onClick={p.onLeave} aria-label={p.amHost ? 'Close room' : 'Leave room'}
          style={{ appearance: 'none', minHeight: 44, minWidth: 64, padding: '0 14px', borderRadius: 10, cursor: 'pointer', background: 'transparent', color: TEND.paperText,
            border: `1.5px solid ${TEND.fieldEdge}`, fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 14 }}>
          {p.amHost ? 'Close' : 'Leave'}
        </button>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: TEND.mint }}>
          <Icon name="tend" size={26} detail="full" />
          <span style={{ fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 30, letterSpacing: '.04em', color: TEND.paperText, lineHeight: 1 }}>Tend</span>
        </div>
        <div style={{ width: 64 }} />
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 14px 10px' }}>
        {/* the ledger sheet: room code, then the plots */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: compact ? 8 : 12, padding: compact ? '10px 12px' : '14px 14px 16px', borderRadius: 14,
          background: TEND.paper, color: TEND.ink, boxShadow: `0 3px 0 rgba(0,0,0,.35)`, boxSizing: 'border-box',
          backgroundImage: `linear-gradient(${TEND.paperRule} 1px, transparent 1px)`, backgroundSize: '100% 26px', backgroundPosition: '0 8px' }}>
          <div style={{ flex: 'none' }}>
            <div style={{ ...label, color: TEND.inkSoft, marginBottom: 6 }}>Room code · say it aloud</div>
            <div role="img" aria-label={`Room code ${p.roomCode.split('').join(' ')}`} style={{ display: 'flex', gap: 6, justifyContent: 'space-between' }}>
              {p.roomCode.split('').map((c, i) => (
                <span key={i} style={{ flex: 1, maxWidth: 60, aspectRatio: '4 / 5', display: 'grid', placeItems: 'center', borderRadius: 6, background: TEND.paper,
                  border: `2px solid ${TEND.ink}`, boxShadow: `inset 0 -3px 0 ${TEND.paperShade}`, fontFamily: TEND_FONT.hand, fontVariationSettings: HAND_VARIATION,
                  fontWeight: 800, fontSize: compact ? 30 : 38, lineHeight: 1 }}>{c}</span>
              ))}
            </div>
          </div>

          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ ...label, color: TEND.inkSoft, margin: '2px 0 6px', display: 'flex', justifyContent: 'space-between' }}>
              <span>Plots · {p.seats.length} of {p.maxSeats}</span>
              <span>{p.minSeats === 1 ? 'plays solo or up to six' : `needs ${p.minSeats}+`}</span>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`, gap: 8 }}>
              {Array.from({ length: p.maxSeats }, (_, i) => {
                const s = p.seats[i] ?? null
                return <Plot key={s?.id ?? `open${i}`} seat={s} me={!!s && s.id === p.meId} compact={compact} />
              })}
            </div>
          </div>
        </div>

        {/* Advanced tasks */}
        <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', borderRadius: 12, background: TEND.fieldRaised, border: `1.5px solid ${TEND.fieldEdge}` }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>Advanced tasks: {p.advanced ? 'on' : 'off'}</div>
            <div style={{ fontSize: 12, lineHeight: 1.3, color: TEND.paperTextSoft }}>
              {p.advanced ? 'The harder task cards join the deck.' : 'Off: only the basic task cards are dealt.'}
              {!p.amHost && ' Only the host can change it.'}
            </div>
          </div>
          <button type="button" role="switch" aria-checked={p.advanced} aria-label="Advanced tasks" disabled={!p.amHost} onClick={() => p.onAdvanced(!p.advanced)}
            style={{ appearance: 'none', flex: 'none', position: 'relative', width: 64, height: 44, borderRadius: 22, cursor: p.amHost ? 'pointer' : 'default', opacity: p.amHost ? 1 : 0.6,
              background: p.advanced ? TEND.mintDim : TEND.field, border: `2px solid ${p.advanced ? TEND.mint : TEND.fieldEdge}` }}>
            <span style={{ position: 'absolute', top: 5, left: p.advanced ? 24 : 5, width: 30, height: 30, borderRadius: '50%', background: p.advanced ? TEND.paperText : TEND.paperTextSoft, transition: 'left .15s' }} />
          </button>
        </div>

        {tall && (
          <div style={{ flex: 'none' }}>
            <div style={{ ...label, color: TEND.paperTextSoft, marginBottom: 5 }}>How a round goes · 12 rounds, scored at rounds 6, 10 and the end</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {STEPS.map(s => (
                <div key={s.n} style={{ padding: '6px 8px 7px', borderRadius: 8, background: TEND.fieldRaised, border: `1px solid ${TEND.fieldEdge}` }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 2 }}>
                    <span style={{ width: 18, height: 18, display: 'grid', placeItems: 'center', borderRadius: 4, background: TEND.mint, color: TEND.field, fontSize: 11, fontWeight: 800 }}>{s.n}</span>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>{s.head}</span>
                  </div>
                  <div style={{ fontSize: 11.5, lineHeight: 1.3, color: TEND.paperTextSoft }}>{s.body}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* start */}
      <div style={{ flex: 'none', padding: '8px 14px 12px', background: TEND.fieldRaised, borderTop: `2px solid ${TEND.fieldEdge}` }}>
        {p.error && <div role="alert" style={{ fontSize: 13, color: TEND.warn, marginBottom: 6 }}>{p.error}</div>}
        {p.amHost ? (
          <button type="button" disabled={!enough || p.starting} onClick={enough ? p.onStart : p.onWaiting}
            style={{ appearance: 'none', width: '100%', minHeight: 52, borderRadius: 12, cursor: enough && !p.starting ? 'pointer' : 'default', fontFamily: TEND_FONT.display, fontWeight: 700,
              fontSize: 20, letterSpacing: '.03em', background: enough ? TEND.mint : TEND.fieldEdge, color: enough ? TEND.field : TEND.paperTextSoft,
              border: 'none', boxShadow: `inset 0 -4px 0 ${enough ? TEND.mintDim : '#173629'}` }}>
            {p.starting ? 'Starting…' : enough ? 'Start the season' : `Waiting for players (${p.seats.length}/${p.minSeats})`}
          </button>
        ) : (
          <div style={{ textAlign: 'center', fontSize: 14, color: TEND.paperTextSoft, minHeight: 52, display: 'grid', placeItems: 'center' }}>Waiting for the host to start…</div>
        )}
      </div>
    </TendFrame>
  )
}
