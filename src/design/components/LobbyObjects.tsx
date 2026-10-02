// Round 8 (final_A/lobby2/HANDOFF_LOBBY2.md §3): each game's lobby is its own object, in its own materials.
// The game's lamp is the room (the table colour behind the object, the tray, the strip); the object on it has real
// colours of its own: paper and paint, manila and a red stamp, dark wood and coloured beer mats, red and blue doors,
// a rainbow track. Every scene takes the room code, the range, the count and the seats, and lays itself out between
// the top strip and the settings strip (LobbyLayout `scene`). Nothing scrolls the page; a seats area scrolls inside
// itself only if it must (Two Rooms with many players on a short phone).
//
//   SketchbookScene   A Fake Artist   white paper on a red cover, graphite, a palette of paint; players on paint blobs
//   DossierScene      Spyfall         a manila folder, a red CONFIDENTIAL stamp, a steel clip; players as photos
//   PubScene          Skull           the code chalked on a slate; a dark wood pub table; each player on a different mat
//   DoorsScene        Two Rooms       an enamel sign; a red door and a blue door with warm light under them
//   BoardScene        What On Earth   the code on a navy box lid with a rainbow band; a many-coloured race track
//   BoardSide         What On Earth   one team's side of the board (Teams, host)
//   PaperSeats        the seat grid for light surfaces: each token on its own backdrop, names in ink, "You" as a plate
//   CodeBlock, JoinedRow   the rows the objects share
//   PAD, FILE, PUB, DOORS, BOARD   each scene's palette (colours commented with what they're for and their contrast)
import { useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { C, T, chalkA, inkA } from '../tokens'
import { Icon } from '../icons'
import { useGameTheme } from '../theme'
import { initialsFor } from '../utils'
import { RoomCode } from './RoomCode'
import { Token } from './Token'
import type { SeatInfo } from './Lobby'

// ── Palettes ─────────────────────────────────────────────────────────────────────────────────────
/** A Fake Artist: the sketch pad. Text on paper is graphite (13.5 : 1) or graphiteSoft (6.3 : 1). */
export const PAD = {
  paper: '#F4F0E6',        // the page. graphite 13.5 · graphiteSoft 6.3
  paperEdge: '#D8D0BE',    // the page's edge and the sheets under it (non-text)
  cover: '#C8452D',        // the red card cover showing above and behind the page (the strong accent)
  coverDark: '#8F2E1C',    // the cover's edge
  spiral: '#9AA0A6',       // steel rings
  graphite: '#2E2E33',     // the code, names
  graphiteSoft: '#5B5B62', // labels, "Open"
  pencil: '#F2C230',       // the HB pencil's paint
  eraser: '#E58A9A',
  paints: ['#E8B923', '#D6452F', '#2F6FD6', '#2E9E5B', '#8A4FC7'], // the palette swatches
  blobs: ['#D6452F', '#2F6FD6', '#2E9E5B', '#8A4FC7', '#E07A1F'], // the paint under each player (no yellow: it would hide the Highlighter you ring)
} as const

/** Spyfall: the dossier. Text on manila is ink (7.9 : 1) or inkSoft (5.4 : 1); on the sheet 13.2 / 9.0 : 1. */
export const FILE = {
  manila: '#D9B26F',       // the folder. ink 7.9 · inkSoft 5.4
  manilaDark: '#BF9650',   // the tab and the folder's back edge
  sheet: '#F1EADB',        // the paper clipped inside (non-text here)
  ink: '#2A2118',          // the code, names
  inkSoft: '#4A3B27',      // labels, "Open" (darker than the pub's: #5A4A33 is 4.3 on manila)
  stamp: '#C0392B',        // CONFIDENTIAL (decorative, the strong accent)
  clip: '#A9B1B9',         // steel clip
  clipDark: '#6E767E',
  photo: '#1F262C',        // the photo behind each player's token
  corner: '#141414',       // photo corners and redaction bars
} as const

/** Skull: the pub. Names on the dark wood are Chalk (12.9 : 1). */
export const PUB = {
  wood: '#3A2416',         // the table top. Chalk 12.9
  woodEdge: '#221409',     // its rim
  grain: 'rgba(0,0,0,.22)',
  brass: '#B08A4A',        // the rail round the table (decorative)
  slate: '#2C3133',        // the board the code is chalked on. Chalk 12.4 · chalk .75 7.6
  slateFrame: '#5B3A22',
  mats: [                  // each place's beer mat: ground, print (all decorative; tokens sit on them)
    { bg: '#E9DCC0', ink: '#B3262D', print: 'rings' },
    { bg: '#1F6B5C', ink: '#E9DCC0', print: 'star' },
    { bg: '#D9A426', ink: '#3A2416', print: 'stripes' },
    { bg: '#1D2B5C', ink: '#E3B04B', print: 'rings' },
    { bg: '#A8322D', ink: '#F1E6CF', print: 'dots' },
    { bg: '#2B2B2B', ink: '#C9C2B0', print: 'star' },
  ],
} as const

/** Two Rooms: the doors. The sign is cream enamel, ink text 13.3 : 1. */
export const DOORS = {
  red: '#B3362F',          // Room A's door (the red team's colour)
  redPanel: '#8E2723',
  blue: '#2F5BA8',         // Room B's door (the blue team's colour)
  bluePanel: '#23457F',
  frame: '#5A3A22',        // door frames and the skirting
  light: '#FFC266',        // the warm light under each door
  knob: '#D4A94A',
  enamel: '#EFE6CF',       // the sign. ink 13.3 · inkSoft 6.6
  enamelEdge: '#8C7A5A',
  ink: '#2A2118',
  inkSoft: '#5A4A33',
} as const

/** What On Earth: the board. Text on the lid is Chalk (14.3 : 1). */
export const BOARD = {
  lid: '#1B2440',          // the box lid. Chalk 14.3 · chalk .75 8.4
  lidEdge: '#0F1528',
  rainbow: ['#E8453C', '#F28C28', '#F5C518', '#3DBB5B', '#2E86DE', '#8E44AD'], // the band and the track's spaces
  start: '#F3F0E7',
  saucer: '#9FE3D0',       // the saucer on the start
  saucerDark: '#3E9C88',
} as const

// ── shared rows ──────────────────────────────────────────────────────────────────────────────────
/** "Room code" · range, then the code (T.code 44 + a 44 Share icon). `tone` 'ink' on paper, manila and enamel. */
export function CodeBlock({ code, rangeText, labelColor, tone = 'chalk', ink }: { code: string; rangeText?: string; labelColor?: string; tone?: 'chalk' | 'ink'; ink?: string }) {
  const lc = labelColor ?? (tone === 'ink' ? inkA(0.78) : chalkA(0.75))
  return (
    <div data-part="code">
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, height: 18 }}>
        <span style={{ ...T.label, lineHeight: '18px', color: lc }}>Room code</span>
        {rangeText && <span style={{ ...T.small, color: lc, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{rangeText}</span>}
      </div>
      <div style={{ marginTop: 2 }}><RoomCode code={code} iconShare tone={tone} ink={ink} /></div>
    </div>
  )
}

/** "{n} joined" · a note on the right (e.g. "You’re the host."). */
export function JoinedRow({ joined, note, color = chalkA(0.75), strong = C.chalk, style }: { joined: number; note?: string; color?: string; strong?: string; style?: CSSProperties }) {
  return (
    <div data-part="status" style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flex: 'none', ...style }}>
      <span style={{ ...T.label, fontWeight: 620, color: strong, whiteSpace: 'nowrap' }}>{joined} joined</span>
      {note && <span style={{ ...T.small, color, textAlign: 'right' }}>{note}</span>}
    </div>
  )
}

/** The seats area: takes the rest, centres its content, scrolls inside itself only if it must. */
function SeatsArea({ children, style, bleed = 0 }: { children: ReactNode; style?: CSSProperties; bleed?: number }) {
  return (
    <div data-part="seats" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', margin: bleed ? `0 -${bleed}px` : undefined, ...style }}>
      <div style={{ margin: 'auto 0' }}>{children}</div>
    </div>
  )
}

/**
 * Seats on a light surface (paper, manila). Each token sits on its own dark-enough backdrop (`backdrop(i, filled)`,
 * 56 × 56, centred behind the token) so the wood and the you ring read; the name is in `ink` under it; "You" is a
 * filled plate (lamp.you, onYou) in every lamp, since Highlighter text can't be read on paper. Open seats: a dashed
 * ring in `soft` and "Open". Arrivals drop in; away players dim to .45. 5 columns, 64 each; rows 84 apart.
 */
export function PaperSeats({ seats, open, backdrop, ink, soft, cols = 5 }: {
  seats: SeatInfo[]
  open: number
  backdrop: (i: number, filled: boolean) => { node: ReactNode; behind: string }
  ink: string
  soft: string
  cols?: number
}) {
  const { lamp } = useGameTheme()
  const initials = initialsFor(seats.map(s => s.name))
  const firstIds = useRef<Set<string> | null>(null)
  if (firstIds.current === null) firstIds.current = new Set(seats.map(s => s.id))
  const cells = seats.length + open
  return (
    <div data-part="paper-seats" style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 64px)`, justifyContent: 'center', columnGap: 0, rowGap: 10, padding: '8px 0 0' }}>
      {Array.from({ length: cells }, (_, i) => {
        const s = seats[i]
        const bd = backdrop(i, !!s)
        const fresh = s && !firstIds.current!.has(s.id)
        return (
          <div key={s ? s.id : `open-${i}`} role="img" aria-label={s ? `${s.name}${s.you ? ', you' : ''}${s.away ? ', away' : ''}` : 'Open seat'}
            style={{ width: 64, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ position: 'relative', width: 56, height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span aria-hidden style={{ position: 'absolute', inset: 0 }}>{bd.node}</span>
              {s
                ? <div aria-hidden className={fresh ? 'pg-seat-drop' : undefined} style={{ position: 'relative', opacity: s.away ? 0.45 : 1 }}>
                    <Token name={s.name} initials={initials[i]} you={s.you} showName={false} behind={bd.behind} />
                  </div>
                : <span style={{ position: 'relative', width: 44, height: 44, borderRadius: '50%', border: `1.5px dashed ${soft}`, boxSizing: 'border-box' }} />}
            </div>
            {s && s.you
              ? <span aria-hidden style={{ height: 16, padding: '0 8px', borderRadius: 999, background: lamp.you, color: lamp.onYou, fontSize: 12, lineHeight: '16px', fontWeight: 720 }}>You</span>
              : <span aria-hidden style={{ ...T.token, color: s ? ink : soft, maxWidth: 62, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s ? s.name : 'Open'}</span>}
          </div>
        )
      })}
    </div>
  )
}

export interface SceneProps {
  code: string
  rangeText: string
  joined: number
  /** "You’re the host." or a hint */
  note?: string
}

// ── A Fake Artist: the sketch pad ────────────────────────────────────────────────────────────────
/** White paper on a red card cover (showing above the spiral and behind the page's lower right), steel rings,
 *  the code in graphite with a stroke of red paint under it, a palette of five paint swatches, the players each on a
 *  blob of paint, and a yellow HB pencil resting on the page (idle: it rocks). */
export function SketchbookScene({ code, rangeText, joined, note, seats, open }: SceneProps & { seats: SeatInfo[]; open: number }) {
  const [ref, w] = useWidth()
  const rings = Math.max(0, Math.floor((w - 24) / 20))
  return (
    <div ref={ref} data-part="object" style={{ flex: 1, minHeight: 0, margin: '14px 16px 0', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      {/* the cover: a red card behind the page, showing at the top and offset at the lower right */}
      <div aria-hidden style={{ position: 'absolute', left: 4, right: -4, top: -6, bottom: -5, background: PAD.cover, borderRadius: 8, boxShadow: `0 3px 0 ${PAD.coverDark}` }} />
      <div aria-hidden style={{ position: 'absolute', left: 2, right: -2, top: 2, bottom: -2, background: PAD.paperEdge, borderRadius: 5 }} />
      <div style={{
        position: 'relative', flex: 1, minHeight: 0, background: PAD.paper, borderRadius: 5,
        padding: '18px 14px 10px', display: 'flex', flexDirection: 'column',
      }}>
        <CodeBlock code={code} rangeText={rangeText} tone="ink" ink={PAD.graphite} labelColor={PAD.graphiteSoft} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}>
          <svg aria-hidden width="150" height="12" viewBox="0 0 150 12" style={{ display: 'block' }}>
            <path d="M2 7c20-4 36-4 56-1M66 6c22-3 50-4 82 0" stroke={PAD.paints[1]} strokeWidth="3.5" fill="none" strokeLinecap="round" />
          </svg>
          <span aria-hidden style={{ display: 'flex', gap: 5 }}>
            {PAD.paints.map((p, i) => <span key={i} style={{ width: 14, height: 14, borderRadius: i % 2 ? '45% 55% 50% 50%' : '55% 45% 52% 48%', background: p }} />)}
          </span>
        </div>
        <JoinedRow joined={joined} note={note} strong={PAD.graphite} color={PAD.graphiteSoft} style={{ marginTop: 8 }} />
        <SeatsArea bleed={12}>
          <PaperSeats seats={seats} open={open} ink={PAD.graphite} soft={PAD.graphiteSoft}
            backdrop={(i, filled) => {
              const p = PAD.blobs[i % PAD.blobs.length]
              return {
                behind: p,
                node: filled
                  ? <span style={{ position: 'absolute', inset: 0, background: p, borderRadius: i % 2 ? '48% 52% 45% 55%' : '53% 47% 55% 45%', transform: `rotate(${(i * 37) % 60 - 30}deg)` }} />
                  : null,
              }
            }} />
        </SeatsArea>
      </div>
      {/* spiral binding: steel rings over the cover and the page */}
      <div aria-hidden style={{ position: 'absolute', left: 12, right: 12, top: -9, height: 18, display: 'flex', justifyContent: 'space-between', pointerEvents: 'none' }}>
        {Array.from({ length: rings }, (_, i) => (
          <span key={i} style={{ width: 8, height: 18, borderRadius: 4, border: `2px solid ${PAD.spiral}`, boxSizing: 'border-box', boxShadow: `inset 0 -2px 0 ${inkA(0.25)}` }} />
        ))}
      </div>
      {/* the pencil */}
      <svg aria-hidden className="pg-idle-rock" width="96" height="22" viewBox="0 0 96 22"
        style={{ position: 'absolute', right: 6, bottom: 10, transform: 'rotate(-16deg)', pointerEvents: 'none' }}>
        <path d="M6 11L18 5h62v12H18z" fill={PAD.pencil} />
        <path d="M18 5h62v4H18z" fill="rgba(255,255,255,.28)" />
        <path d="M80 5h6v12h-6z" fill={PAD.spiral} />
        <path d="M86 5h5a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5z" fill={PAD.eraser} />
        <path d="M6 11L18 5v12z" fill="#E7C9A0" /><path d="M6 11l5-2.5v5z" fill={PAD.graphite} />
      </svg>
    </div>
  )
}

// ── Spyfall: the dossier ─────────────────────────────────────────────────────────────────────────
/** A manila folder (tab with the pin), a sheet clipped inside, a red CONFIDENTIAL stamp, a steel clip holding the
 *  code, and the players as photos with black corners, names typed under them in ink; two redaction bars (idle:
 *  one slides). */
export function DossierScene({ code, rangeText, joined, note, seats, open }: SceneProps & { seats: SeatInfo[]; open: number }) {
  return (
    <div data-part="object" style={{ flex: 1, minHeight: 0, margin: '8px 16px 0', position: 'relative', display: 'flex', flexDirection: 'column' }}>
      <div aria-hidden style={{ width: 132, height: 22, marginLeft: 10, background: FILE.manilaDark, borderRadius: '6px 6px 0 0', display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px', flex: 'none' }}>
        <Icon name="pin" size={14} color={FILE.ink} strokeWidth={2} />
        <span style={{ display: 'block', height: 3, flex: 1, borderRadius: 2, background: inkA(0.35) }} />
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0, background: FILE.manila, borderRadius: '0 8px 8px 8px', boxShadow: `0 3px 0 ${FILE.manilaDark}`, padding: '14px 12px 10px', display: 'flex', flexDirection: 'column' }}>
        {/* the sheet peeking out at the right */}
        <span aria-hidden style={{ position: 'absolute', right: -3, top: 18, width: 10, bottom: 30, background: FILE.sheet, borderRadius: '0 3px 3px 0' }} />
        <span aria-hidden style={{ position: 'absolute', right: 16, top: 6, transform: 'rotate(8deg)', border: `2.5px solid ${FILE.stamp}`, borderRadius: 4, padding: '1px 6px', color: FILE.stamp, fontFamily: T.label.fontFamily, fontWeight: 800, fontSize: 13, lineHeight: '16px', letterSpacing: '0.14em', opacity: 0.9 }}>CONFIDENTIAL</span>
        <div style={{ position: 'relative', marginTop: 18, padding: '8px 10px', background: FILE.sheet, borderRadius: 3, boxShadow: `0 1px 0 ${FILE.manilaDark}` }}>
          <CodeBlock code={code} rangeText={rangeText} tone="ink" ink={FILE.ink} labelColor={FILE.inkSoft} />
          {/* the steel clip holding the sheet */}
          <svg aria-hidden width="20" height="44" viewBox="0 0 20 44" style={{ position: 'absolute', left: 150, top: -20 }}>
            <path d="M5 40V9a5 5 0 0 1 10 0v27a2.6 2.6 0 0 1-5.2 0V11" fill="none" stroke={FILE.clip} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M5 40V9a5 5 0 0 1 10 0" fill="none" stroke={FILE.clipDark} strokeWidth="1" strokeLinecap="round" opacity=".6" />
          </svg>
        </div>
        <JoinedRow joined={joined} note={note} strong={FILE.ink} color={FILE.inkSoft} style={{ marginTop: 12 }} />
        <SeatsArea bleed={10}>
          <PaperSeats seats={seats} open={open} ink={FILE.ink} soft={FILE.inkSoft}
            backdrop={(_, filled) => ({
              behind: FILE.photo,
              node: filled ? (
                <span style={{ position: 'absolute', inset: 0, background: FILE.photo, borderRadius: 2 }}>
                  {[[0, 0, 0], [1, 0, 90], [1, 1, 180], [0, 1, 270]].map(([x, y, r], k) => (
                    <svg key={k} width="10" height="10" viewBox="0 0 10 10" style={{ position: 'absolute', [x ? 'right' : 'left']: -2, [y ? 'bottom' : 'top']: -2, transform: `rotate(${r}deg)` } as CSSProperties}>
                      <path d="M0 0h10L0 10z" fill={FILE.corner} />
                    </svg>
                  ))}
                </span>
              ) : null,
            })} />
        </SeatsArea>
        <div aria-hidden style={{ position: 'absolute', left: 14, bottom: 12, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <span className="pg-idle-slide" style={{ width: 64, height: 7, background: FILE.corner, borderRadius: 1 }} />
          <span style={{ width: 40, height: 7, background: FILE.corner, borderRadius: 1 }} />
        </div>
      </div>
    </div>
  )
}

// ── Skull: the pub ───────────────────────────────────────────────────────────────────────────────
function MatPrint({ print, ink }: { print: string; ink: string }) {
  if (print === 'star') return <svg width="60" height="60" viewBox="0 0 60 60" style={{ position: 'absolute', inset: 0 }}><path d="M30 6l6 16h17l-14 10 5 17-14-10-14 10 5-17L7 22h17z" fill="none" stroke={ink} strokeWidth="1.6" opacity=".7" /></svg>
  if (print === 'stripes') return <span style={{ position: 'absolute', inset: 0, borderRadius: 6, background: `repeating-linear-gradient(45deg, ${ink} 0 3px, transparent 3px 11px)`, opacity: 0.35 }} />
  if (print === 'dots') return <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: `radial-gradient(${ink} 1.6px, transparent 2.2px) 0 0/9px 9px`, opacity: 0.55 }} />
  return <span style={{ position: 'absolute', inset: 5, borderRadius: '50%', boxShadow: `inset 0 0 0 2px ${ink}, inset 0 0 0 6px transparent, inset 0 0 0 8px ${ink}` }} />
}

/** The code chalked on a slate in a wood frame; below, a round pub table in dark wood with a brass rail, and at each
 *  place a different beer mat (cream, teal, mustard, navy, red, black; rings, star, stripes, dots). Players sit on the
 *  mats, from the top clockwise; open places are empty (dashed). The new mat slides in. */
export function PubScene({ code, rangeText, joined, note, seats, open }: SceneProps & { seats: SeatInfo[]; open: number }) {
  const [ref, size] = useSize()
  const n = seats.length + open
  const initials = initialsFor(seats.map(s => s.name))
  const D = Math.max(0, Math.min(size.w - 110, size.h - 92, 236))
  const cx = size.w / 2, cy = size.h / 2 - 6
  const R = D / 2 + 20
  const place = (i: number) => {
    const t = -Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2
    return { x: cx + R * Math.cos(t), y: cy + R * Math.sin(t) }
  }
  const firstIds = useRef<Set<string> | null>(null)
  if (firstIds.current === null) firstIds.current = new Set(seats.map(s => s.id))
  return (
    <div data-part="object" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ margin: '10px 16px 0', padding: '10px 14px 10px', background: PUB.slate, borderRadius: 4, border: `6px solid ${PUB.slateFrame}`, boxShadow: `0 3px 0 ${inkA(0.35)}`, flex: 'none' }}>
        <CodeBlock code={code} rangeText={rangeText} />
      </div>
      <JoinedRow joined={joined} note={note} style={{ padding: '12px 16px 0' }} />
      <div ref={ref} data-part="seats" style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        {size.w > 0 && (
          <>
            <div aria-hidden style={{ position: 'absolute', left: cx - D / 2, top: cy - D / 2, width: D, height: D, borderRadius: '50%', background: PUB.wood, boxShadow: `0 0 0 5px ${PUB.brass}, 0 0 0 9px ${PUB.woodEdge}, 0 10px 0 5px ${inkA(0.35)}` }}>
              {[0.28, 0.46, 0.64, 0.82].map((f, k) => (
                <span key={k} style={{ position: 'absolute', left: `${50 - f * 50}%`, top: `${50 - f * 50}%`, width: `${f * 100}%`, height: `${f * 100}%`, borderRadius: '50%', border: `1px solid ${PUB.grain}`, boxSizing: 'border-box' }} />
              ))}
            </div>
            {Array.from({ length: n }, (_, i) => {
              const p = place(i)
              const s = seats[i]
              const mat = PUB.mats[i % PUB.mats.length]
              const fresh = s && !firstIds.current!.has(s.id)
              const square = i % 3 === 2
              return (
                <div key={s ? s.id : `open-${i}`} className={fresh ? 'pg-coaster-in' : undefined} style={{ position: 'absolute', left: p.x - 32, top: p.y - 30, width: 64, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span aria-hidden style={{ position: 'absolute', top: -8, left: 2, width: 60, height: 60, borderRadius: square ? 8 : '50%', transform: square ? 'rotate(12deg)' : undefined, background: s ? mat.bg : 'transparent', border: s ? 'none' : `1.5px dashed ${chalkA(0.3)}`, boxSizing: 'border-box', boxShadow: s ? `0 2px 0 ${inkA(0.4)}` : undefined, overflow: 'hidden' }}>
                    {s && <MatPrint print={mat.print} ink={mat.ink} />}
                  </span>
                  {s
                    ? <div className={fresh ? 'pg-seat-drop' : undefined} style={{ position: 'relative', opacity: s.away ? 0.45 : 1 }}><Token name={s.name} initials={initials[i]} you={s.you} behind={mat.bg} ariaLabel={s.away ? `${s.name}, away` : undefined} /></div>
                    : <div style={{ position: 'relative', marginTop: 52 }}><span style={{ ...T.token, color: chalkA(0.55) }}>Open</span></div>}
                </div>
              )
            })}
          </>
        )}
      </div>
    </div>
  )
}

// ── Two Rooms: the doors ─────────────────────────────────────────────────────────────────────────
/** A cream enamel sign with the code (screwed to the wall), over a red door and a blue door in wood frames, warm light
 *  spilling from under each (idle: it breathes); the players wait in the hallway below. */
export function DoorsScene({ code, rangeText, joined, note, children }: SceneProps & { children: ReactNode }) {
  const compact = useShortViewport()
  const dh = compact ? 64 : 82
  const door = (right: boolean) => {
    const face = right ? DOORS.blue : DOORS.red, panel = right ? DOORS.bluePanel : DOORS.redPanel
    return (
      <div aria-hidden style={{ position: 'relative', width: 84, height: dh + 5, padding: '5px 5px 0', background: DOORS.frame, borderRadius: '5px 5px 0 0', boxSizing: 'border-box' }}>
        <div style={{ position: 'relative', width: '100%', height: '100%', background: face, borderRadius: '2px 2px 0 0' }}>
          <span style={{ position: 'absolute', left: 10, right: 10, top: 9, height: dh * 0.34, background: panel, borderRadius: 2 }} />
          <span style={{ position: 'absolute', left: 10, right: 10, bottom: 9, height: dh * 0.3, background: panel, borderRadius: 2 }} />
          <span style={{ position: 'absolute', [right ? 'left' : 'right']: 8, top: dh * 0.5, width: 8, height: 8, borderRadius: '50%', background: DOORS.knob } as CSSProperties} />
        </div>
        {/* light under the door, spilling onto the floor */}
        <span className="pg-idle-breathe" style={{ position: 'absolute', left: 2, right: 2, bottom: -14, height: 14, background: `linear-gradient(${DOORS.light}, rgba(255,194,102,0))`, clipPath: 'polygon(8% 0, 92% 0, 100% 100%, 0 100%)' }} />
      </div>
    )
  }
  return (
    <div data-part="object" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ margin: '10px 16px 0', padding: '10px 14px', background: DOORS.enamel, borderRadius: 8, boxShadow: `inset 0 0 0 2px ${DOORS.enamelEdge}, 0 3px 0 ${inkA(0.35)}`, position: 'relative', flex: 'none' }}>
        <span aria-hidden style={{ position: 'absolute', left: 5, top: '50%', width: 5, height: 5, borderRadius: '50%', background: DOORS.enamelEdge }} />
        <span aria-hidden style={{ position: 'absolute', right: 5, top: '50%', width: 5, height: 5, borderRadius: '50%', background: DOORS.enamelEdge }} />
        <CodeBlock code={code} rangeText={rangeText} tone="ink" ink={DOORS.ink} labelColor={DOORS.inkSoft} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 40, marginTop: 12, flex: 'none', borderBottom: `4px solid ${DOORS.frame}`, paddingBottom: 0 }}>
        {door(false)}{door(true)}
      </div>
      <JoinedRow joined={joined} note={note} style={{ padding: '14px 16px 0' }} />
      <SeatsArea>{children}</SeatsArea>
    </div>
  )
}

// ── What On Earth: the board ─────────────────────────────────────────────────────────────────────
/** The code on a navy box lid with a rainbow band down its left; a race track of 16 spaces in the six rainbow colours
 *  on a wave, a white start and a chequered finish, the saucer on the start (idle: it bobs). `children` is the seats,
 *  or (host, Teams) the two sides. */
export function BoardScene({ code, rangeText, joined, note, children, teams, target = 16 }: SceneProps & { children: ReactNode; teams?: boolean; target?: number }) {
  const [ref, w] = useWidth()
  return (
    <div ref={ref} data-part="object" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ margin: '10px 16px 0', display: 'flex', background: BOARD.lid, borderRadius: 8, boxShadow: `0 3px 0 ${BOARD.lidEdge}`, overflow: 'hidden', flex: 'none' }}>
        <span aria-hidden style={{ width: 18, display: 'flex', flexDirection: 'column', flex: 'none' }}>
          {BOARD.rainbow.map(c => <span key={c} style={{ flex: 1, background: c }} />)}
        </span>
        <div style={{ flex: 1, minWidth: 0, padding: '10px 12px' }}><CodeBlock code={code} rangeText={rangeText} /></div>
      </div>
      {!teams && (
        <svg aria-hidden width={w} height={48} viewBox={`0 0 ${w} 48`} data-part="track" style={{ display: 'block', flex: 'none', marginTop: 8 }}>
          {(() => {
            const x0 = 60, x1 = Math.max(x0 + 10, w - 30)
            const pt = (i: number) => { const t = i / (target - 1); return { x: x0 + (x1 - x0) * t, y: 27 + 9 * Math.sin(t * Math.PI * 2.5) } }
            const pts = Array.from({ length: target }, (_, i) => pt(i))
            return (
              <>
                <path d={`M${pts.map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`} stroke={chalkA(0.2)} strokeWidth={3} fill="none" />
                {pts.map((p, i) => {
                  if (i === target - 1) return (
                    <g key={i} transform={`translate(${p.x - 8} ${p.y - 8})`}>
                      <rect width="16" height="16" rx="3" fill={C.ink} />
                      {[0, 1, 2, 3].map(k => <rect key={k} x={(k % 2) * 8} y={Math.floor(k / 2) * 8} width="8" height="8" fill={k === 0 || k === 3 ? BOARD.start : 'transparent'} />)}
                    </g>
                  )
                  return <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 6.5 : 5.5} fill={i === 0 ? BOARD.start : BOARD.rainbow[(i - 1) % BOARD.rainbow.length]} stroke={inkA(0.35)} strokeWidth={1} />
                })}
              </>
            )
          })()}
          <g className="pg-idle-bob"><g transform="translate(14 8) scale(1.5)">
            <ellipse cx="10" cy="12.5" rx="8.5" ry="3" fill={BOARD.saucer} stroke={BOARD.saucerDark} strokeWidth="1" />
            <path d="M6 11.4a4 4 0 0 1 8 0" fill="rgba(243,240,231,.55)" stroke={BOARD.saucerDark} strokeWidth="1" />
            <path d="M6 16.2l-1 1.6M14 16.2l1 1.6" stroke={BOARD.saucer} strokeWidth="1.2" strokeLinecap="round" />
          </g></g>
        </svg>
      )}
      <JoinedRow joined={joined} note={note} style={{ padding: teams ? '12px 16px 0' : '6px 16px 0' }} />
      <SeatsArea>{children}</SeatsArea>
    </div>
  )
}

/** One side of the board (Teams, host): the team's colour as the side's own ground (deep), a rainbow-free band, the
 *  flag and the name. */
export function BoardSide({ label, color, deep, square, children }: { label: string; color: string; deep: string; square?: boolean; children: ReactNode }) {
  return (
    <div data-part="side" style={{ flex: 1, minWidth: 0, borderRadius: 10, background: deep, boxShadow: `inset 0 5px 0 ${color}, 0 3px 0 ${inkA(0.35)}`, padding: '13px 6px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px 2px' }}>
        <span style={{ width: 14, height: 14, borderRadius: square ? 2 : '50%', background: color, flex: 'none' }} />
        <span style={{ ...T.label, color: C.chalk }}>{label}</span>
      </div>
      {children}
    </div>
  )
}

// ── small hooks ──────────────────────────────────────────────────────────────────────────────────
/** True under 700 px of viewport height (375 × 667): the shorter doors. */
export function useShortViewport(): boolean {
  const q = '(max-height: 699px)'
  const [c, setC] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useLayoutEffect(() => {
    const m = window.matchMedia?.(q)
    if (!m) return
    const on = () => setC(m.matches)
    on()
    m.addEventListener?.('change', on)
    return () => m.removeEventListener?.('change', on)
  }, [])
  return c
}

function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const read = () => setSize(s => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }))
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, size] as const
}
function useWidth() {
  const [ref, size] = useSize()
  return [ref, size.w] as const
}
