// Duel for Middle-earth, round 2: the lobby (L1, L1w), the opening with the sides drawn (OP1) and the full-screen
// chapter openings (CH1–CH3), as final_A/lotr/v2/frames-table.js draws them.
import { useEffect, useRef } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { an } from './motion'
import type { Side } from '../../types/lotr'
import { AGE_SHAPES, AGE_SPAN } from '../duel/shapes'
import { BANDS, World } from './art'
import { AMB, INK, MUT, Tok, sideLit } from './Card'
import { Mark } from './Parts'
import { Bowl } from './TableV2'
import type { Lit } from './TableV2'
import type { Frame } from './frame'

/** The lobby's geometry (design's `lob`). */
export function lobbyGeom(F: Frame) {
  const ty = F.st + (F.c ? 24 : F.big ? 40 : 30)
  const cy = ty + (F.c ? 112 : F.big ? 150 : 138)
  const hy = cy + (F.c ? 92 : F.big ? 118 : 110)
  const sky = hy + (F.c ? 150 : 170) - 10
  return { ty, cy, hy, sky, by: F.H - F.sb - 12 - 52 }
}

/** The night behind the lobby, its two hills, and the ground under them. */
export function LobbyWorld({ F }: { F: Frame }) {
  const { hy, sky } = lobbyGeom(F)
  const W = F.W
  const h = sky - hy + 40
  return (
    <>
      <World w={W} h={sky} o={{ bands: BANDS[1], hz: hy + 30, near: false, seed: 12, stars: 110, moon: [W - 58, F.st + (F.c ? 52 : 86), F.c ? 11 : 15],
        doom: [W * 0.9, hy + 28, F.c ? 44 : 60, {}], tower: [W * 0.98, hy + 20, F.c ? 36 : 48], clouds: 5 }} />
      <svg className="abs" style={{ left: 0, top: hy }} width={W} height={h} viewBox="0 0 430 210" preserveAspectRatio="none" aria-hidden>
        <path d="M0 84 L52 46 L103 17 L146 63 L215 94 L284 59 L327 13 L378 50 L430 84 V210 H0Z" fill="#2A2740" />
        <path d="M90 30 L103 17 L116 30 L108 27 L103 32 L97 27Z M314 27 L327 13 L340 27 L332 24 L327 29 L321 24Z" fill="#C9C4D6" opacity=".6" />
        <path d="M0 120 L108 92 L215 130 L322 88 L430 120 V210 H0Z" fill="#1A1A1E" />
      </svg>
      <div className="abs" style={{ left: 0, top: sky, width: W, height: F.H - sky, background: '#1A1A1E' }} />
    </>
  )
}

export function LobbyTitle({ F }: { F: Frame }) {
  const { ty } = lobbyGeom(F)
  return (
    <div className="abs" style={{ left: 0, top: ty, width: F.W, textAlign: 'center' }}>
      <div className="disp" style={{ fontSize: F.c ? 36 : F.big ? 50 : 44, lineHeight: 1.05 }}>Duel for<br />Middle-earth</div>
      <div style={{ font: "500 14px/20px 'Work Sans'", color: MUT, marginTop: 10 }}>Two players · about 30 minutes</div>
    </div>
  )
}

/** A seat: its brazier (M28 lights it when the player joins), the token, the name, the role. */
export function Seat({ F, left, side, lit, name, role, faded, flip, flipDelay = 0, style }: {
  F: Frame; left: boolean; side: Side | 'none'; lit: Lit; name: ReactNode; role: ReactNode; faded?: boolean
  /** M29: the token flips to its side */
  flip?: boolean; flipDelay?: number; style?: CSSProperties
}) {
  const { hy } = lobbyGeom(F)
  const sw = Math.min(170, F.W / 2 - 24)
  // both seats level (the user's call, 2026-10-28; design raised the right one 4 px with its hill)
  const sy = hy + (F.c ? 6 : 12)
  const x = F.W * (left ? 0.25 : 0.75) - sw / 2
  return (
    <div className="abs" style={{ left: x, top: sy, width: sw, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 6, ...style }}>
      <div style={{ position: 'relative', width: 30, height: 36, transform: 'scale(1.6)', transformOrigin: '50% 100%', marginBottom: 12 }}>
        {/* M28: a player joins: the flame grows from 0 (360 land), the glow blooms (500 settle) */}
        {lit && <span key={`g${lit}`} aria-hidden style={{ position: 'absolute', left: -15, top: -24, width: 60, height: 60, borderRadius: '50%', pointerEvents: 'none',
          background: `radial-gradient(${lit === 'o' ? 'rgba(229,102,74,.45)' : lit === 'b' ? 'rgba(142,195,244,.45)' : 'rgba(255,181,71,.45)'},rgba(0,0,0,0) 70%)`, animation: 'lotr-bloom 500ms cubic-bezier(.2,.8,.2,1) both' }} />}
        <div key={lit} style={lit ? { animation: 'lotr-flare 360ms cubic-bezier(.3,1.4,.5,1) both', transformOrigin: '50% 100%' } : undefined}>
          <Bowl x={0} y={0} mark="parts/flame" lit={lit} noMark />
        </div>
      </div>
      {/* a flex box, so a blank token sits exactly where a drawn one does (inline, its baseline moved the name) */}
      <span style={{ display: 'flex', position: 'relative', ...(flip ? { animation: `lotr-flipx 520ms cubic-bezier(.2,.8,.2,1) ${flipDelay}ms both` } : {}) }}>
        <Tok side={side} s={44} />
        {/* the flip starts from the token's back (design's undrawn slate token) and shows the side only once edge-on */}
        {flip && <span aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', animation: `lotr-back-half 520ms linear ${flipDelay}ms both` }}><Tok side="none" s={44} /></span>}
      </span>
      {/* M28: name and role fade in, rising 6 px (220 settle at 160) */}
      <b key={`n${String(name)}`} style={{ font: "700 17px/1.2 'Work Sans'", opacity: faded ? 0.6 : 1, animation: faded ? undefined : 'lotr-rise6 220ms cubic-bezier(.2,.8,.2,1) 160ms both' }}>{name}</b>
      <span key={`r${String(name)}`} style={{ font: "500 14px/1.3 'Work Sans'", color: MUT, animation: flip ? `lotr-fade-in 220ms cubic-bezier(.2,.8,.2,1) ${flipDelay + 520}ms both` : faded ? undefined : 'lotr-rise6 220ms cubic-bezier(.2,.8,.2,1) 160ms both' }}>{role}</span>
    </div>
  )
}

/** "Win at once by", where the big phones have room (L1). */
export function WinChips({ F, y }: { F: Frame; y: number }) {
  const { sky } = lobbyGeom(F)
  const gapT = sky + 8, gapB = y - 34
  if (F.c || gapB - gapT < 56) return null
  return (
    <div className="abs" style={{ left: 16, top: Math.round((gapT + gapB) / 2 - 30), width: F.W - 32 }}>
      <div className="fl" style={{ marginBottom: 8 }}>Win at once by</div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {([['parts/ring', 'The Quest'], ['races/elves', 'Six Races'], ['parts/banner', 'Seven Regions']] as const).map(([m, t]) => (
          <span key={t} className="chip" style={{ height: 32, padding: '0 12px 0 10px' }}><Mark name={m} size={16} color={AMB} />{t}</span>
        ))}
      </div>
    </div>
  )
}

/** OP1: the sides are drawn: both tokens turn to their sides, then who leads what, then chapter I deals. */
export function OpeningV2({ F, me, them, onSkip }: {
  F: Frame
  me: { name: string; side: Side }
  them: { name: string; side: Side }
  onSkip: () => void
}) {
  const { cy, sky } = lobbyGeom(F)
  const y2 = sky + (F.c ? 12 : 24)
  const start = (s: Side) => (s === 'fellowship' ? '3 coins · 2 Units in Arnor · Frodo and Sam set out' : '2 coins · 2 Units in Mordor · the Nazgûl ride')
  const lead = me.side === 'fellowship' ? 'You lead the Fellowship' : 'You lead the forces of Sauron'
  const sideName = (s: Side) => (s === 'fellowship' ? 'The Fellowship' : 'Sauron')
  return (
    <div className="abs" style={{ inset: 0, zIndex: 40, background: '#1A1A1E' }} onClick={onSkip} role="dialog" aria-label="The sides are drawn">
      <LobbyWorld F={F} />
      <LobbyTitle F={F} />
      <div className="abs" style={{ left: 0, top: cy + 24, width: F.W, textAlign: 'center' }}><span className="fl">The sides are drawn</span></div>
      <Seat F={F} left side={me.side} lit={sideLit(me.side)} name={`${me.name} · you`} role={sideName(me.side)} flip />
      <Seat F={F} left={false} side={them.side} lit={sideLit(them.side)} name={them.name} role={sideName(them.side)} flip flipDelay={160} />
      <div className="abs" style={{ left: 16, top: y2, width: F.W - 32, animation: 'lotr-rise8 300ms cubic-bezier(.2,.8,.2,1) 700ms both' }}>
        <div className="disp" style={{ fontSize: F.c ? 26 : 32, lineHeight: 1.1 }}>{lead}</div>
        <div style={{ display: 'flex', flexDirection: 'column', marginTop: 12 }}>
          {[me, them].map((p, i) => (
            <div key={i} className="rowx" style={{ alignItems: 'center' }}><span><Tok side={p.side} s={24} /></span><span><b style={{ color: INK }}>{i === 0 ? 'You' : p.name}</b> · {start(p.side)}</span></div>
          ))}
        </div>
      </div>
      <div className="abs" style={{ left: 0, top: F.H - F.sb - 12 - 40, width: F.W, textAlign: 'center', font: "600 14px/40px 'Work Sans'", color: MUT }}>Dealing chapter I</div>
    </div>
  )
}

const CH_LINE = {
  1: 'Frodo and Sam leave the Shire. 20 cards are dealt, 3 set aside.',
  2: (gap: number) => `The road darkens. The Nazgûl are ${gap} behind.`,
  3: 'The last chapter. Most Regions wins if no one wins first.',
}

/** CH1–CH3 (M30): the chapter's own sky, its numeral, beacons lit along the ridge, a line, who begins, the layout's outline. */
export function ChapterOpening({ F, chapter, gap, begins, onSkip, leaving, cut }: {
  F: Frame; chapter: 1 | 2 | 3; gap: number; begins: { side: Side; you: boolean; name: string }; onSkip: () => void; leaving?: boolean
  /** straight after OP1: it's there at once, with no fade showing the table between the two */
  cut?: boolean
}) {
  const W = F.W, H = F.H
  const ry = Math.round(H * 0.76)
  const bsz = F.c ? 1.2 : 1.6
  const beacons: [number, string, number][] = (chapter === 1 ? [[0.2, 'y'], [0.5, 'y']] : chapter === 2 ? [[0.1, 'y'], [0.3, 'o'], [0.5, 'y'], [0.7, 'o']]
    : [[0, 'y'], [0.17, 'o'], [0.33, 'y'], [0.5, 'o'], [0.67, 'y'], [0.83, 'o']]).map(([f, l]) => [f as number, l as string, bsz])
  const line = chapter === 2 ? CH_LINE[2](gap) : CH_LINE[chapter]
  const span = AGE_SPAN[chapter], mid = (span.cols - 1) / 2
  const mw = F.c ? 16 : 20, mh = Math.round(mw * 1.38), y0 = ry + (F.c ? 18 : 40), stp = F.c ? 9 : 12
  // M30: the beacon towers catch fire left to right, 160 apart (360 land at 1100): each flame and its glow grows from the tower
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const towers = [...el.querySelectorAll('path[d^="M0 -14 Q-6 -19"]')].map(p => p.parentElement as Element | null).filter((g): g is Element => !!g)
    const x = (g: Element) => Number(/translate\(([-\d.]+)/.exec(g.getAttribute('transform') ?? '')?.[1] ?? 0)
    towers.sort((a, b) => x(a) - x(b)).forEach((g, i) => {
      ;[...g.children].slice(2).forEach(part => {
        const s = (part as SVGElement).style
        s.transformBox = 'fill-box'; s.transformOrigin = part.tagName === 'circle' ? '50% 50%' : '50% 100%'
        // the glows keep their own faint opacity: they only grow
        an(part, [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.65 }, { transform: 'scale(1)' }], 360, 1100 + i * 160, 'land')
      })
    })
  }, [chapter])
  return (
    <div ref={ref} className="abs" role="dialog" aria-label={`Chapter ${['', 'I', 'II', 'III'][chapter]}`} onClick={onSkip}
      style={{ inset: 0, zIndex: 40, background: '#1A1A1E', animation: leaving ? 'lotr-liftout 500ms cubic-bezier(.65,0,.35,1) both' : cut ? undefined : 'lotr-fade-in 600ms cubic-bezier(.65,0,.35,1) both', ['--fy' as string]: '-40px' } as CSSProperties}>
      <World w={W} h={H} o={{ bands: BANDS[chapter], hz: ry, pal: chapter === 3 ? 'deep' : 'night', seed: chapter * 3 + 1, stars: 140, moon: chapter === 3 ? null : [W * 0.18, H * 0.42, F.c ? 12 : 16],
        doom: [W * 0.82, ry - 6, H * (chapter === 3 ? 0.2 : 0.16), {}], tower: [W * 0.96, ry - 20, H * 0.12, chapter === 3], beacons, clouds: 6 }} />
      <div className="abs" style={{ left: 0, top: ry, width: W, height: H - ry, background: '#1A1A1E' }} />
      <div className="abs" style={{ left: 0, top: Math.round(H * (F.c ? 0.1 : 0.15)), width: W, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: F.c ? 6 : 10, textAlign: 'center' }}>
        <span className="fl" style={{ fontSize: 14, letterSpacing: '.3em', color: INK }}>Chapter</span>
        <span className="disp" style={{ fontSize: F.c ? 170 : F.big ? 250 : 226, lineHeight: 0.86, textShadow: '0 0 60px rgba(255,181,71,.25)', animation: 'lotr-numeral 700ms cubic-bezier(.2,.8,.2,1) 200ms both' }}>{['', 'I', 'II', 'III'][chapter]}</span>
        <span style={{ width: 56, height: 2, background: AMB, margin: `${F.c ? 6 : 12}px 0` }} />
        <span style={{ font: `600 ${F.c ? 16 : 18}px/1.35 'Work Sans'`, color: INK, maxWidth: W - 60, animation: 'lotr-fade-in 300ms linear 900ms both' }}>{line}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, font: "600 15px 'Work Sans'", color: MUT, animation: 'lotr-fade-in 300ms linear 900ms both' }}>
          <Tok side={begins.side} s={26} />{begins.you ? 'You begin' : `${begins.name} begins`}
        </span>
      </div>
      {AGE_SHAPES[chapter].map((s, i) => (
        <i key={i} className="mi" style={{ left: W / 2 + (s.x - mid) * (mw + 3) - mw / 2, top: y0 + s.row * stp, width: mw, height: mh, background: 'none', border: '1.2px dashed rgba(243,238,228,.35)' }} />
      ))}
      <div className="abs" style={{ left: 0, top: H - F.sb - (F.c ? 30 : 44), width: W, textAlign: 'center', font: "500 13px 'Work Sans'", color: MUT }}>Tap to skip</div>
    </div>
  )
}

