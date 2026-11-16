// The Home banners lab at /#/home-lab: Home's real tabletop scene with the five stacked boxes given a minimal front:
// the box's own colour, the name on the left, and a small line drawing made just for these strips fading in on the
// right in the game's accent. A look to judge, not a change: real Home passes no `stackSkin`.
// The lid, the lamp, the pool of light and every position are the live Home's.
import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { GAMES } from '../design/games'
import { Screen, TabletopScene, CodeEntry } from '../design/components'
import type { SceneGame } from '../design/components'
import { Icon } from '../design/icons'
import { C, T, TABLETOP, chalkA } from '../design/tokens'
import { ART } from '../design/moreArt/MoreGamesTiles'
import { ART_H, ART_W } from '../design/moreArt/ArtSvg'
import { isCompact, codeBoxWidth } from '../design/tabletop'
import { getAppHeight } from '../design/appHeight'
import { viewH, viewW } from '../design/simulate'

const MAIN = GAMES.filter(g => g.shelf === 'main' && !g.hidden)
const EXTRAS = GAMES.filter(g => g.shelf === 'more' && !g.hidden && !g.moreOnly)

// ── the drawings: 120 × 48, one stroke weight, the game's accent for lines, its deep colour for soft fills ──
const hex = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 180) * (60 * i - 30)
    return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`
  }).join(' ')

function Drawing({ id, ink, soft, rich }: { id: string; ink: string; soft: string; rich: boolean }): ReactNode {
  const line = { fill: 'none', stroke: ink, strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  const shp = { ...line, fill: rich ? soft : ('none' as string) }
  switch (id) {
    case 'botc': // the tower at night: roof, clock, two low roofs, a moon, three stars
      return (
        <>
          <path d="M50 46 V16 L60 3 L70 16 V46" {...line} fill={soft} />
          <circle cx="60" cy="25" r="6" {...shp} />
          <path d="M60 25 V21 M60 25 L63 27" {...line} />
          <path d="M16 46 V35 L26 28 L36 35 V46 M84 46 V33 L95 25 L106 33 V46" {...line} />
          <path d="M100 8 a5 5 0 1 0 5 6 a4 4 0 1 1 -5 -6" {...line} />
          <circle cx="82" cy="9" r="1" fill={ink} /><circle cx="36" cy="12" r="1" fill={ink} /><circle cx="22" cy="20" r="1" fill={ink} />
          <path d="M8 46 H112" {...line} />
        </>
      )
    case 'fakeArtist': // one line that doesn't quite belong, and the pencil that drew it
      return (
        <>
          <path d="M6 36 C22 6 34 46 52 24 S78 8 92 22" {...line} />
          <path d="M92 22 L106 8 L110 12 L96 26 Z" {...line} fill={soft} />
          <path d="M92 22 L90 30 L96 26" {...line} />
          <circle cx="62" cy="40" r="1.2" fill={ink} /><circle cx="70" cy="42" r="1.2" fill={ink} />
        </>
      )
    case 'whatOnEarth': // a globe, and someone saying something about it
      return (
        <>
          <circle cx="48" cy="26" r="18" {...line} fill={soft} />
          <ellipse cx="48" cy="26" rx="8" ry="18" {...shp} />
          <path d="M30 26 H66 M33 17 H63 M33 35 H63" {...line} />
          <path d="M80 6 H104 a3 3 0 0 1 3 3 V17 a3 3 0 0 1 -3 3 H94 L88 27 V20 H80 a3 3 0 0 1 -3 -3 V9 a3 3 0 0 1 3 -3 Z" {...line} />
          <circle cx="85" cy="13" r="1.2" fill={ink} /><circle cx="92" cy="13" r="1.2" fill={ink} /><circle cx="99" cy="13" r="1.2" fill={ink} />
        </>
      )
    case 'harmonies': // a few hex tiles, one planted
      return (
        <>
          <polygon points={hex(40, 33, 11)} {...shp} fill={soft} />
          <polygon points={hex(59, 33, 11)} {...shp} />
          <polygon points={hex(78, 33, 11)} {...shp} fill={soft} />
          <polygon points={hex(49.5, 16.5, 11)} {...shp} />
          <polygon points={hex(68.5, 16.5, 11)} {...shp} fill={soft} />
          <path d="M68.5 21 V12 M68.5 15 q5 -5 7 -4 q-1 5 -7 4 M68.5 17 q-5 -4 -7 -3 q1 5 7 3" {...line} strokeWidth={1.3} />
        </>
      )
    case 'duel': // two pyramids, a sun
      return (
        <>
          <path d="M34 46 L64 12 L94 46 Z" {...line} fill={soft} />
          <path d="M64 12 V46" {...line} strokeWidth={1.1} />
          <path d="M8 46 L24 28 L40 46" {...line} />
          <circle cx="98" cy="14" r="6" {...shp} />
          <path d="M98 4 V2 M108 14 H110 M88 14 H86 M105 7 L106.5 5.5 M91 7 L89.5 5.5" {...line} strokeWidth={1.3} />
          <path d="M4 46 H116" {...line} />
        </>
      )
    default:
      return null
  }
}

// ── three more looks: cut-paper layers, a seal, a pattern ──
const rect = (x: number, y: number, w: number) => `M${x} 48 V${y} H${x + w} V48 Z`

/** Cut paper: two or three layers of flat shape along the bottom, one accent light above. */
function Cutout({ id, g }: { id: string; g: SceneGame }) {
  const far = g.lamp.deep, near = g.lamp.raised, lit = g.lamp.accent
  switch (id) {
    case 'botc':
      return (
        <>
          <circle cx="96" cy="12" r="6" fill={lit} fillOpacity=".8" />
          <path d="M0 48 V32 L10 26 L20 32 V38 L34 30 L46 38 V48 Z M70 48 V34 L82 26 L94 34 V48 Z" fill={far} />
          <path d="M44 48 V22 L56 6 L68 22 V48 Z" fill={near} />
          <circle cx="56" cy="26" r="4" fill={g.lamp.table} />
          <path d="M0 48 V42 H120 V48 Z" fill={near} />
        </>
      )
    case 'fakeArtist':
      return (
        <>
          <circle cx="100" cy="12" r="6" fill={lit} fillOpacity=".8" />
          <path d={`${rect(8, 30, 12)} ${rect(24, 22, 10)} ${rect(70, 28, 12)} ${rect(86, 34, 14)} ${rect(104, 24, 12)}`} fill={far} />
          <path d={`${rect(36, 20, 14)} ${rect(54, 8, 12)} M60 8 V2`} fill={near} stroke={near} strokeWidth="1.5" />
          <path d="M0 48 V43 H120 V48 Z" fill={near} />
        </>
      )
    case 'whatOnEarth':
      return (
        <>
          <circle cx="70" cy="30" r="13" fill={lit} fillOpacity=".55" />
          <path d="M0 48 V34 Q22 22 44 36 T96 32 T120 36 V48 Z" fill={far} />
          <path d="M0 48 V42 Q30 34 60 43 T120 40 V48 Z" fill={near} />
        </>
      )
    case 'harmonies':
      return (
        <>
          <circle cx="98" cy="12" r="6" fill={lit} fillOpacity=".8" />
          <path d="M0 48 V34 Q24 20 48 34 T96 30 T120 34 V48 Z" fill={far} />
          <path d="M0 48 V42 Q30 34 60 42 T120 40 V48 Z" fill={near} />
          <path d="M30 40 V32 M64 41 V30 M92 40 V33" stroke={near} strokeWidth="1.5" />
          <circle cx="30" cy="29" r="5" fill={near} /><circle cx="64" cy="27" r="6" fill={near} /><circle cx="92" cy="30" r="4.5" fill={near} />
        </>
      )
    default: // duel
      return (
        <>
          <circle cx="98" cy="14" r="7" fill={lit} fillOpacity=".8" />
          <path d="M30 48 L62 12 L94 48 Z" fill={far} />
          <path d="M0 48 L18 30 L36 48 Z" fill={far} />
          <path d="M0 48 V40 Q40 32 80 42 T120 40 V48 Z" fill={near} />
        </>
      )
  }
}

/** A seal: the game's own emblem in a ring, big, half off the edge. */
function Seal({ g }: { g: SceneGame }) {
  return (
    <span style={{ position: 'absolute', right: 76, top: '50%', width: 42, height: 42, transform: 'translateY(-50%)', display: 'grid', placeItems: 'center' }}>
      <svg viewBox="0 0 74 74" width="42" height="42" style={{ position: 'absolute', inset: 0 }}>
        <circle cx="37" cy="37" r="35" fill={g.lamp.raised} />
        <circle cx="37" cy="37" r="35" fill="none" stroke={g.lamp.accent} strokeOpacity=".55" strokeWidth="1.2" strokeDasharray="1.5 4.5" strokeLinecap="round" />
        <circle cx="37" cy="37" r="27" fill="none" stroke={g.lamp.accent} strokeOpacity=".4" strokeWidth="1.2" />
      </svg>
      <span style={{ position: 'relative', display: 'block', lineHeight: 0 }}><Icon name={g.emblem} size={24} color={g.lamp.accent} strokeWidth={1.6} /></span>
    </span>
  )
}

/** A pattern: one small mark repeated, tone on tone, fading out toward the name. */
function Pattern({ id, g }: { id: string; g: SceneGame }) {
  const ink = g.lamp.accent
  const pid = `hb-pat-${id}`
  const mark: Record<string, ReactNode> = {
    botc: <><circle cx="9" cy="9" r="5" fill="none" stroke={ink} strokeWidth="1.2" /><path d="M9 6 V9 L11 10.5" fill="none" stroke={ink} strokeWidth="1.2" strokeLinecap="round" /></>,
    fakeArtist: <path d="M3 15 L13 5 L15 7 L5 17 L2 18 Z" fill="none" stroke={ink} strokeWidth="1.1" strokeLinejoin="round" />,
    whatOnEarth: <><circle cx="9" cy="9" r="5" fill="none" stroke={ink} strokeWidth="1.2" /><path d="M4 9 H14 M9 4 Q6 9 9 14 M9 4 Q12 9 9 14" fill="none" stroke={ink} strokeWidth="1" /></>,
    harmonies: <polygon points={hex(9, 9, 6.5)} fill="none" stroke={ink} strokeWidth="1.2" />,
    duel: <path d="M2 14 L9 4 L16 14 Z" fill="none" stroke={ink} strokeWidth="1.2" strokeLinejoin="round" />,
  }
  return (
    <svg width="100%" height="100%" style={{ display: 'block' }}>
      <defs><pattern id={pid} width="20" height="20" patternUnits="userSpaceOnUse">{mark[id]}</pattern></defs>
      <rect width="100%" height="100%" fill={`url(#${pid})`} />
    </svg>
  )
}

// Four levels, from the quietest to the first look: a line drawing, a filled drawing, the painted All games scene
// fading in behind the name, and the painted scene across the whole front.
type Level = 'line' | 'flat' | 'cutout' | 'seal' | 'pattern' | 'fade' | 'paint'
const LEVELS: { id: Level; label: string }[] = [
  { id: 'line', label: 'Line' }, { id: 'flat', label: 'Flat' }, { id: 'cutout', label: 'Cut paper' }, { id: 'seal', label: 'Seal' },
  { id: 'pattern', label: 'Pattern' }, { id: 'fade', label: 'Fading' }, { id: 'paint', label: 'Painted' },
]
const optLevel = (): Level => {
  const v = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('v')
  return LEVELS.some(l => l.id === v) ? (v as Level) : 'line'
}
/** Which band of the 358 × 150 painting shows in the strip (0 = top, 1 = bottom). */
const BAND = 0.62

function Front({ g, w, h, level }: { g: SceneGame; w: number; h: number; level: Level }) {
  const name = g.name.length <= 20 ? g.name : g.shortName
  const size = h > 50 ? 20 : 18
  const drawn = level === 'line' || level === 'flat'
  const artW = Math.min(140, Math.round(w * 0.46))
  const Art = ART[g.id]
  const innerH = Math.round((w * ART_H) / ART_W)
  const top = -Math.round(Math.max(0, innerH - h) * BAND)
  return (
    <span aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', overflow: 'hidden', background: g.lamp.table }}>
      {level === 'cutout' ? (
        <span style={{ position: 'absolute', right: 68, top: 0, bottom: 0, width: Math.min(150, Math.round(w * 0.42)), display: 'block', WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 45%)', maskImage: 'linear-gradient(90deg, transparent 0%, #000 45%)' }}>
          <svg viewBox="0 0 120 48" width="100%" height="100%" preserveAspectRatio="xMaxYMax meet" style={{ display: 'block' }}><Cutout id={g.id} g={g} /></svg>
        </span>
      ) : level === 'seal' ? <Seal g={g} /> : level === 'pattern' ? (
        <span style={{ position: 'absolute', inset: 0, display: 'block', overflow: 'hidden', opacity: 0.5, WebkitMaskImage: 'linear-gradient(90deg, transparent 48%, #000 70%, transparent calc(100% - 64px))', maskImage: 'linear-gradient(90deg, transparent 48%, #000 70%, transparent calc(100% - 64px))' }}>
          <Pattern id={g.id} g={g} />
        </span>
      ) : drawn ? (
        <span style={{
          position: 'absolute', right: 72, top: 3, bottom: 3, width: artW, display: 'block', opacity: level === 'flat' ? 1 : 0.85,
          WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 55%)', maskImage: 'linear-gradient(90deg, transparent 0%, #000 55%)',
        }}>
          <svg viewBox="0 0 120 48" width="100%" height="100%" preserveAspectRatio="xMaxYMid meet" style={{ display: 'block' }}>
            <Drawing id={g.id} ink={level === 'flat' ? g.lamp.foil : g.lamp.accent} soft={level === 'flat' ? g.lamp.deep : g.lamp.raised} rich={level === 'flat'} />
          </svg>
        </span>
      ) : (
        <>
          <span style={{ position: 'absolute', left: 0, top, width: w, height: innerH, display: 'block' }}>{Art && <Art />}</span>
          <span style={{ position: 'absolute', inset: 0, background: level === 'fade'
            ? `linear-gradient(90deg, ${g.lamp.table} 0%, ${g.lamp.table}E6 26%, ${g.lamp.table}99 48%, ${g.lamp.table}33 70%, ${g.lamp.table}00 92%)`
            : 'radial-gradient(ellipse at 0% 50%, rgba(12,9,7,.82) 0%, rgba(12,9,7,.6) 38%, rgba(12,9,7,0) 80%)' }} />
          {/* the painted art has its own bubbles and tiles at the right: the count gets a dark chip to stay readable */}
          <span style={{ position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)', width: 56, height: 24, borderRadius: 12, background: 'rgba(20,16,13,.78)' }} />
        </>
      )}
      <span style={{ position: 'relative', paddingLeft: 14, ...T.heading, fontWeight: 700, fontSize: size, lineHeight: `${size + 4}px`, color: C.chalk, whiteSpace: 'nowrap', textShadow: '0 2px 0 rgba(12,9,7,.55)' }}>{name}</span>
      <span style={{ position: 'absolute', right: 12, top: 0, bottom: 0, display: 'flex', alignItems: 'center', gap: 3, ...T.small, fontSize: 13, fontWeight: 560, color: C.chalk }}>
        <Icon name="person" size={13} strokeWidth={2} />{g.players}
      </span>
    </span>
  )
}

export default function HomeBannersLab() {
  const [level, setLevel] = useState<Level>(optLevel)
  const [size, setSize] = useState(() => ({ w: Math.min(viewW(), 480), h: Math.round(getAppHeight() || viewH()) }))
  useEffect(() => {
    const on = () => setSize({ w: Math.min(viewW(), 480), h: Math.round(getAppHeight() || viewH()) })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  const { w, h } = size
  return (
    <Screen fixedHeight style={{ paddingTop: 0, background: TABLETOP.wall, overflowY: 'auto', position: 'fixed', top: 0, left: 0, right: 0, height: 'var(--pg-app-h, 100dvh)' }}>
      <TabletopScene
        games={MAIN} extras={EXTRAS}
        width={w} height={h} safeTop={0} safeBottom={0} compact={isCompact(h, 0, 0)}
        placeCard={{
          heading: <h2 style={{ ...T.heading, color: C.chalk, margin: 0 }}>Got a room code?</h2>,
          code: <CodeEntry value="" onChange={() => {}} boxWidth={codeBoxWidth(w)} boxHeight={58} />,
          helper: <span style={{ ...T.small, color: C.smoke }}>Open rooms</span>,
        }}
        onPick={() => {}} onSeeAll={() => {}} onMore={() => {}} onDevtools={() => {}}
        entrance={false} stackSkin={(g, fw, fh) => <Front g={g} w={fw} h={fh} level={level} />}
      />
<button type="button" onClick={() => setLevel(LEVELS[(LEVELS.findIndex(l => l.id === level) + 1) % LEVELS.length].id)}        aria-label="Change the look"        style={{ position: 'fixed', top: 8, right: 8, height: 30, padding: '0 12px', borderRadius: 16, border: `1px solid ${chalkA(0.35)}`, background: 'rgba(20,16,13,.9)', color: C.chalk, zIndex: 40, whiteSpace: 'nowrap', ...T.label, fontSize: 12 }}>        {LEVELS.find(l => l.id === level)!.label} · {LEVELS.findIndex(l => l.id === level) + 1}/{LEVELS.length}      </button>
    </Screen>
  )
}
