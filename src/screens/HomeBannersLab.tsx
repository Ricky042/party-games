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
import { C, T, TABLETOP } from '../design/tokens'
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
          <path d="M104 8 a5 5 0 1 0 5 6 a4 4 0 1 1 -5 -6" {...line} />
          <circle cx="82" cy="9" r="1" fill={ink} /><circle cx="36" cy="12" r="1" fill={ink} /><circle cx="22" cy="20" r="1" fill={ink} />
          <path d="M8 46 H112" {...line} />
        </>
      )
    case 'fakeArtist': // one line that doesn't quite belong, and the pencil that drew it
      return (
        <>
          <path d="M6 36 C22 6 34 46 52 24 S78 8 92 22" {...line} />
          <path d="M92 22 L110 6 L114 10 L96 26 Z" {...line} fill={soft} />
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
          <path d="M82 4 H110 a3 3 0 0 1 3 3 V17 a3 3 0 0 1 -3 3 H98 L90 27 V20 H82 a3 3 0 0 1 -3 -3 V7 a3 3 0 0 1 3 -3 Z" {...line} />
          <circle cx="88" cy="12" r="1.2" fill={ink} /><circle cx="96" cy="12" r="1.2" fill={ink} /><circle cx="104" cy="12" r="1.2" fill={ink} />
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

function Front({ g, w, h }: { g: SceneGame; w: number; h: number }) {
  const name = g.name.length <= 20 ? g.name : g.shortName
  const size = h > 50 ? 20 : 18
  const artW = Math.min(150, Math.round(w * 0.5))
  return (
    <span aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', overflow: 'hidden', background: g.lamp.table }}>
      <span style={{
        position: 'absolute', right: 44, top: 3, bottom: 3, width: artW, display: 'block', opacity: 0.85,
        WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, #000 55%)', maskImage: 'linear-gradient(90deg, transparent 0%, #000 55%)',
      }}>
        <svg viewBox="0 0 120 48" width="100%" height="100%" preserveAspectRatio="xMaxYMid meet" style={{ display: 'block' }}>
          <Drawing id={g.id} ink={g.lamp.accent} soft={g.lamp.deep} rich={false} />
        </svg>
      </span>
      <span style={{ position: 'relative', paddingLeft: 14, ...T.heading, fontWeight: 700, fontSize: size, lineHeight: `${size + 4}px`, color: C.chalk, whiteSpace: 'nowrap' }}>{name}</span>
      <span style={{ position: 'absolute', right: 12, top: 0, bottom: 0, display: 'flex', alignItems: 'center', gap: 3, ...T.small, fontSize: 13, fontWeight: 560, color: C.chalk }}>
        <Icon name="person" size={13} strokeWidth={2} />{g.players}
      </span>
    </span>
  )
}

export default function HomeBannersLab() {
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
        entrance={false} stackSkin={(g, fw, fh) => <Front g={g} w={fw} h={fh} />}
      />
    </Screen>
  )
}
