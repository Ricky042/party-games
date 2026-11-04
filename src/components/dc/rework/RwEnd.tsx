// The Rework's end (design_handoff_rework screens 29, 29b): THE END with how it ended, the winner on gold rays, a row
// per player with the breakdown chips (cards, ↻ face up, Super-Villains, Double Life, Weaknesses) and the tie-break line;
// a row opened: every card by kind, each kind's VP, ↻ face up names, Double Life's gold chip.
import type React from 'react'
import type { CardFaceData } from '../types'
import { DcFrame } from '../Frame'
import { BottomBar, PrimaryButton, SecondaryButton, WaitingButton } from '../BottomBar'
import { viewW } from '../../../design/simulate'
import { rw, disp, num, body, shout } from './theme'
import { Mark, SeatDisc } from './parts'
import { RwMini } from './cards'
import { CallRays } from './RwTakeovers'
import { RwStrip } from './RwViews'
import type { RwSeat } from './RwViews'

const mo = (v: Record<string, string | number>) => v as React.CSSProperties

export interface EndRow {
  pid: string; name: string; seat: number; you: boolean; rank: number; vp: number; win: boolean
  cards: number; faceUp: number; svVp: number; doubleLife: number; weak: number
  /** "ties Sam · more Super-Villains" */
  tie?: string
}

function Chip({ children, tone = 'card', dashed }: { children: React.ReactNode; tone?: 'card' | 'ink' | 'gold'; dashed?: boolean }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, height: 20, padding: '0 7px', boxSizing: 'border-box', border: '1.5px ' + (dashed ? 'dashed' : 'solid') + ' ' + rw.ink, borderRadius: 10,
      background: tone === 'ink' ? rw.ink : tone === 'gold' ? rw.gold : rw.card, color: tone === 'ink' ? rw.card : rw.ink, ...body(11, 700, { lineHeight: 1 }), whiteSpace: 'nowrap' }}>{children}</span>
  )
}

export function RwEndView({ why, winner, rows, onRow, host, onLeave, onAgain }: {
  why: string; winner: { seat: number; initial: string; title: string; line: string } | null
  rows: EndRow[]; onRow: (pid: string) => void; host: boolean; onLeave: () => void; onAgain: () => void
}) {
  const short = viewW() < 390
  return (
    <DcFrame>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div className="dc-anim rw-slam dc-ease-snap" style={{ ...shout(short ? 54 : 62), transform: 'rotate(-4deg)', transformOrigin: 'left center', ...mo({ '--d': '240ms' }) }}>THE END</div>
        <div style={{ flex: 'none', background: rw.white, color: rw.ink, border: '2px solid ' + rw.ink, boxShadow: '2px 2px 0 ' + rw.ink, padding: '4px 8px', ...body(12, 700, { lineHeight: 1.2 }), textAlign: 'center', maxWidth: 110 }}>{why}</div>
      </div>
      {winner ? (
        <div className="dc-anim rw-slam dc-ease-snap" style={{ flex: 'none', position: 'relative', overflow: 'hidden', minHeight: 84, border: '2.5px solid ' + rw.ink, borderRadius: 8, boxShadow: '4px 4px 0 ' + rw.ink,
          display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', background: rw.gold, ...mo({ '--d': '240ms', '--t': '600ms' }) }}>
          <CallRays a={rw.gold} b="#e8b93a" vignette={false} />
          <div style={{ position: 'relative' }}><SeatDisc seat={winner.seat} initial={winner.initial} size={56} /></div>
          <div style={{ position: 'relative', minWidth: 0 }}>
            <div style={{ ...shout(short ? 34 : 40, { color: rw.ink, WebkitTextStroke: '0', textShadow: '2px 2px 0 ' + rw.card }), fontFamily: "'Barlow Condensed', system-ui", fontWeight: 800, fontStyle: 'italic', textTransform: 'uppercase' } as React.CSSProperties}>{winner.title}</div>
            <div style={{ ...body(13, 700), color: rw.ink }}>{winner.line}</div>
          </div>
        </div>
      ) : null}
      <div style={{ flex: 'none', ...body(12, 600), color: rw.muted }}>Tap a row for every card, by kind</div>
      <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {rows.map((r, i) => (
          <button key={r.pid} onClick={() => onRow(r.pid)} aria-label={'See ' + (r.you ? 'your' : r.name + '’s') + ' cards'} className="dc-anim dc-rise dc-ease-out"
            style={{ flex: '1 1 0', minHeight: 54, maxHeight: 84, display: 'flex', alignItems: 'center', gap: 8, padding: '4px 10px', border: '2.5px solid ' + rw.ink, borderRadius: 6, background: rw.card, color: rw.ink, textAlign: 'left',
              boxShadow: r.win ? `0 0 0 3px ${rw.gold}, 3px 3px 0 3px ${rw.ink}` : '3px 3px 0 ' + rw.ink, cursor: 'pointer', ...mo({ '--d': '200ms', '--t': 200 + 120 * (rows.length - i) + 'ms' }) }}>
            <span style={{ flex: 'none', width: 16, ...num(18) }}>{r.rank}</span>
            <SeatDisc seat={r.seat} initial={r.name[0]?.toUpperCase() ?? '?'} you={r.you} size={30} />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, minWidth: 0 }}>
                <b style={{ ...disp(20), whiteSpace: 'nowrap' }}>{r.you ? 'You' : r.name}</b>
                {r.tie ? <span style={{ ...body(11, 600), color: rw.muted, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.tie}</span> : null}
              </div>
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', overflow: 'hidden', maxHeight: 44 }}>
                <Chip>Cards {r.cards}</Chip>
                <Chip><Mark k="transform" size={10} sw={2.6} />face up {r.faceUp}</Chip>
                <Chip tone="ink">S-V {r.svVp}</Chip>
                {r.doubleLife ? <Chip tone="gold">Double Life +{r.doubleLife}</Chip> : null}
                {r.weak ? <Chip dashed>Weak −{r.weak}</Chip> : null}
              </div>
            </div>
            <span style={{ flex: 'none', ...num(30) }}>{r.vp}</span>
          </button>
        ))}
      </div>
      <BottomBar>
        <SecondaryButton onPress={onLeave}>{host ? 'Close room' : 'Leave'}</SecondaryButton>
        {host ? <PrimaryButton onPress={onAgain}><span style={disp(23)}>Play again</span></PrimaryButton> : <WaitingButton><span style={body(15, 700)}>The host deals again</span></WaitingButton>}
      </BottomBar>
    </DcFrame>
  )
}

export interface EndGroup { id: string; label: string; vp: number; note?: string; chip?: string; cards: { key: string; card: CardFaceData }[] }

/** 29b · a row opened: every card by kind. */
export function RwBreakdown({ seats, title, seat, initial, you, groups, onCard, onClose }: {
  seats: RwSeat[]; title: string; seat: number; initial: string; you: boolean; groups: EndGroup[]; onCard: (key: string) => void; onClose: () => void
}) {
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 47 }}>
      <DcFrame>
        <RwStrip seats={seats} />
        <div role="dialog" className="dc-anim dc-rise dc-ease-out" style={{ flex: '1 1 0', minHeight: 0, margin: '0 -12px', background: rw.card, color: rw.ink, border: '2.5px solid ' + rw.ink, borderBottom: 'none', borderRadius: '14px 14px 0 0',
          padding: '10px 12px 0', display: 'flex', flexDirection: 'column', gap: 8, ...mo({ '--d': '240ms', '--y': '60px' }) }}>
          <i aria-hidden style={{ width: 40, height: 5, borderRadius: 3, background: rw.muted, opacity: 0.5, alignSelf: 'center', flex: 'none' }} />
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10 }}>
            <SeatDisc seat={seat} initial={initial} you={you} size={36} />
            <span style={{ ...disp(26), flex: 1 }}>{title}</span>
            <button onClick={onClose} style={{ minHeight: 44, minWidth: 44, padding: 0, background: 'transparent', border: 0, ...body(13, 700), color: rw.ink, cursor: 'pointer' }}>Close ✕</button>
          </div>
          <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingBottom: 'max(12px, calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 6px))' }}>
            {groups.map(g => (
              <div key={g.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                  <b style={disp(18)}>{g.label}</b>
                  {g.note ? <span style={{ ...body(12, 600), color: rw.muted, display: 'inline-flex', alignItems: 'center', gap: 3 }}><Mark k="transform" size={12} />{g.note}</span> : null}
                  <span style={{ marginLeft: 'auto', ...num(18) }}>{g.vp}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', paddingLeft: 2 }}>
                  {g.cards.map(c => <RwMini key={c.key} card={c.card} w={40} h={58} onClick={() => onCard(c.key)} />)}
                  {g.chip ? <span style={{ display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 8px', border: '1.5px solid ' + rw.ink, borderRadius: 4, background: rw.gold, ...body(12, 700, { lineHeight: 1 }) }}>{g.chip}</span> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </DcFrame>
    </div>
  )
}
