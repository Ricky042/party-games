// The dungeon builder's props, drawn in SVG. Each is drawn around its cell's floor centre in a space where the cell
// is 100 wide (the diamond spans x -50..50, y -25..25) and "up" is -y. Gradients come from <PropDefs> (Board.tsx).
import type { ReactElement } from 'react'
import type { Look } from './looks'
import { mix } from './looks'
import type { PropId } from './model'

/** A point on the cell: u along the grid's x, v along its y (each -0.5..0.5 across the cell), z up. */
export const P = (u: number, v: number, z = 0): [number, number] => [(u - v) * 50, (u + v) * 25 - z]
const pts = (...ps: [number, number][]) => ps.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')

/** An iso box: top, left-front (+v) and right-front (+u) faces. */
export function Box({ u0, u1, v0, v1, z0 = 0, z1, top, left, right, ink, sw = 1.4 }: { u0: number; u1: number; v0: number; v1: number; z0?: number; z1: number; top: string; left: string; right: string; ink: string; sw?: number }) {
  return (
    <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
      <polygon points={pts(P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1))} fill={left} />
      <polygon points={pts(P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1))} fill={right} />
      <polygon points={pts(P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1))} fill={top} />
    </g>
  )
}

/** An upright cylinder (barrels, pillars, basins) centred at (cx, cy) on screen. */
function Cyl({ cx = 0, cy = 0, rx, h, body, top, ink, bands }: { cx?: number; cy?: number; rx: number; h: number; body: string; top: string; ink: string; bands?: string }) {
  const ry = rx / 2
  return (
    <g stroke={ink} strokeWidth={1.4}>
      <path d={`M${cx - rx},${cy} L${cx - rx},${cy - h} A${rx},${ry} 0 0 0 ${cx + rx},${cy - h} L${cx + rx},${cy} A${rx},${ry} 0 0 1 ${cx - rx},${cy} Z`} fill={body} />
      {bands && <>
        <path d={`M${cx - rx},${cy - h * 0.22} A${rx},${ry} 0 0 0 ${cx + rx},${cy - h * 0.22}`} fill="none" stroke={bands} strokeWidth={2.2} />
        <path d={`M${cx - rx},${cy - h * 0.78} A${rx},${ry} 0 0 0 ${cx + rx},${cy - h * 0.78}`} fill="none" stroke={bands} strokeWidth={2.2} />
      </>}
      <ellipse cx={cx} cy={cy - h} rx={rx} ry={ry} fill={top} />
    </g>
  )
}

const Shadow = ({ rx = 26, ry = 11, y = 2, o = 0.38 }: { rx?: number; ry?: number; y?: number; o?: number }) => (
  <ellipse cx={0} cy={y} rx={rx} ry={ry} fill="#000" opacity={o} />
)

const Eye = ({ x, y, r = 2.6, glow }: { x: number; y: number; r?: number; glow?: string }) => (
  <g><circle cx={x} cy={y} r={r + 1.2} fill={glow ?? '#fff'} /><circle cx={x + 0.4} cy={y + 0.3} r={r * 0.55} fill="#120c08" /></g>
)

function Flame({ x = 0, y = 0, s = 1 }: { x?: number; y?: number; s?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <g className="dg-flick">
        <path d="M0,0 C-9,-6 -8,-16 -2,-24 C-2,-17 3,-17 2,-30 C10,-20 12,-8 0,0 Z" fill="url(#dg-fire)" />
        <path d="M0,-1 C-4,-5 -4,-11 0,-16 C1,-11 5,-8 0,-1 Z" fill="#fff6c2" />
      </g>
    </g>
  )
}

/** Where a prop glows, and in what colour (null: no light). Board draws the light pools from this. */
export function propLight(id: PropId, look: Look): { color: string; r: number; y: number } | null {
  switch (id) {
    case 'brazier': return { color: look.light, r: 120, y: -30 }
    case 'flames': return { color: '#ff8a2a', r: 80, y: -16 }
    case 'hoard': return { color: '#ffd54a', r: 100, y: -14 }
    case 'crystals': return { color: look.accent, r: 95, y: -20 }
    case 'portal': return { color: '#c07bff', r: 105, y: -26 }
    case 'fountain': return { color: '#7fe3ff', r: 80, y: -12 }
    case 'mushrooms': return { color: '#7dffb0', r: 70, y: -8 }
    case 'altar': return { color: look.light, r: 75, y: -26 }
    case 'chest': return { color: '#ffd54a', r: 55, y: -10 }
    case 'slime': return { color: '#9dff6a', r: 40, y: -10 }
    default: return null
  }
}

type Draw = (look: Look) => ReactElement

const DRAW: Record<PropId, Draw> = {
  // ---- traps ----
  spikes: look => (
    <g>
      <polygon points={pts(P(-0.38, -0.38), P(0.38, -0.38), P(0.38, 0.38), P(-0.38, 0.38))} fill={mix(look.seam, '#000', 0.3)} stroke={look.ink} strokeWidth={1.4} />
      {[-0.24, 0, 0.24].flatMap(u => [-0.24, 0, 0.24].map(v => ({ u, v }))).sort((a, b) => (a.u + a.v) - (b.u + b.v)).map(({ u, v }, i) => {
        const [x, y] = P(u, v)
        return (
          <g key={i}>
            <circle cx={x} cy={y} r={3.6} fill="#000" opacity={0.5} />
            <path d={`M${x - 4},${y} L${x},${y - 17} L${x + 4},${y} Z`} fill="url(#dg-metal)" stroke={look.ink} strokeWidth={1} />
            <path d={`M${x - 0.6},${y - 2} L${x},${y - 15}`} stroke="#fff" strokeWidth={0.8} opacity={0.7} />
          </g>
        )
      })}
    </g>
  ),
  pit: look => (
    <g>
      <polygon points={pts(P(-0.4, -0.4), P(0.4, -0.4), P(0.4, 0.4), P(-0.4, 0.4))} fill="#050303" stroke={look.ink} strokeWidth={1.6} />
      <polygon points={pts(P(-0.4, -0.4), P(0.4, -0.4), P(0.4, -0.4, -26), P(-0.4, -0.4, -26))} fill={mix(look.wallR, '#000', 0.55)} />
      <polygon points={pts(P(-0.4, -0.4), P(-0.4, 0.4), P(-0.4, 0.4, -26), P(-0.4, -0.4, -26))} fill={mix(look.wallL, '#000', 0.45)} />
      <ellipse cx={0} cy={6} rx={22} ry={9} fill="url(#dg-void)" />
      {[[-0.1, 0.2], [0.12, 0.05], [0.0, -0.15]].map(([u, v], i) => {
        const [x, y] = P(u, v, -14)
        return <path key={i} d={`M${x - 3},${y} L${x},${y - 9} L${x + 3},${y} Z`} fill="#6d6d74" opacity={0.75} />
      })}
      {[[-0.4, -0.2], [-0.2, -0.4], [0.2, -0.4], [-0.4, 0.2], [0.4, 0.1], [0.1, 0.4]].map(([u, v], i) => {
        const [x, y] = P(u, v)
        return <ellipse key={i} cx={x} cy={y} rx={5} ry={2.8} fill={look.floorA} stroke={look.ink} strokeWidth={1} />
      })}
    </g>
  ),
  flames: look => (
    <g>
      <polygon points={pts(P(-0.3, -0.3), P(0.3, -0.3), P(0.3, 0.3), P(-0.3, 0.3))} fill="#2a2522" stroke={look.ink} strokeWidth={1.4} />
      {[-0.15, 0, 0.15].map(u => { const [a, b] = P(u, -0.3), [c, d] = P(u, 0.3); return <line key={u} x1={a} y1={b} x2={c} y2={d} stroke="#ff7a2a" strokeWidth={2} opacity={0.9} /> })}
      <Flame x={-7} y={2} s={0.85} />
      <Flame x={6} y={-2} s={1.1} />
      <Flame x={0} y={6} s={0.7} />
    </g>
  ),

  // ---- monsters ----
  goblin: look => (
    <g>
      <Shadow rx={18} ry={8} />
      <g className="dg-bob">
        <path d="M-10,0 L-7,-12 L-3,-12 L-4,0 Z M10,0 L7,-12 L3,-12 L4,0 Z" fill="#4f7a2c" stroke={look.ink} strokeWidth={1.3} />
        <path d="M-12,-10 C-14,-26 14,-26 12,-10 C10,-4 -10,-4 -12,-10 Z" fill="#7a4a2a" stroke={look.ink} strokeWidth={1.4} />
        <path d="M-12,-10 L12,-10" stroke="#5a3418" strokeWidth={2} />
        <path d="M-11,-30 L-27,-38 L-13,-26 Z M11,-30 L27,-38 L13,-26 Z" fill="#79b043" stroke={look.ink} strokeWidth={1.3} />
        <ellipse cx={0} cy={-31} rx={13} ry={11} fill="#86c04a" stroke={look.ink} strokeWidth={1.4} />
        <ellipse cx={-3} cy={-36} rx={6} ry={3} fill="#a8dc6c" opacity={0.6} />
        <Eye x={-5} y={-32} r={2.4} glow="#ffe76a" /><Eye x={5} y={-32} r={2.4} glow="#ffe76a" />
        <path d="M-5,-25 Q0,-22 5,-25" stroke={look.ink} strokeWidth={1.4} fill="none" />
        <path d="M-3,-25 L-2,-23 L-1,-25 M2,-25 L3,-23 L4,-25" fill="#fff" />
        <path d="M14,-14 L24,-30" stroke="#c9ced6" strokeWidth={3} strokeLinecap="round" />
        <path d="M12,-12 L17,-16" stroke="#5a3418" strokeWidth={3.4} strokeLinecap="round" />
      </g>
    </g>
  ),
  skeleton: look => (
    <g>
      <Shadow rx={16} ry={7} />
      <g className="dg-sway">
        <path d="M-6,0 L-4,-16 M6,0 L4,-16" stroke="#e9e3d2" strokeWidth={3.2} strokeLinecap="round" />
        <path d="M-9,-17 L9,-17" stroke="#e9e3d2" strokeWidth={3} strokeLinecap="round" />
        <path d="M0,-17 L0,-36" stroke="#e9e3d2" strokeWidth={3} />
        {[-22, -27, -32].map(y => <path key={y} d={`M-8,${y} Q0,${y + 4} 8,${y}`} stroke="#e9e3d2" strokeWidth={2.4} fill="none" />)}
        <path d="M-8,-34 L-15,-22 M8,-34 L15,-22" stroke="#e9e3d2" strokeWidth={2.6} strokeLinecap="round" />
        <path d="M15,-22 L19,-42" stroke="#9aa3ad" strokeWidth={2.6} strokeLinecap="round" />
        <path d="M13,-26 L21,-24" stroke="#6b4b2a" strokeWidth={2.6} strokeLinecap="round" />
        <path d="M-11,-46 C-11,-57 11,-57 11,-46 C11,-40 7,-38 6,-35 L-6,-35 C-7,-38 -11,-40 -11,-46 Z" fill="#f2ecdc" stroke={look.ink} strokeWidth={1.4} />
        <ellipse cx={-4.5} cy={-45} rx={3.2} ry={3.6} fill="#1a1410" /><ellipse cx={4.5} cy={-45} rx={3.2} ry={3.6} fill="#1a1410" />
        <circle cx={-4.5} cy={-45} r={1.2} fill={look.accent} className="dg-twinkle" /><circle cx={4.5} cy={-45} r={1.2} fill={look.accent} className="dg-twinkle" />
        <path d="M-4,-37 L4,-37 M-2,-38.5 L-2,-36 M0,-38.5 L0,-36 M2,-38.5 L2,-36" stroke={look.ink} strokeWidth={0.9} />
      </g>
    </g>
  ),
  slime: () => (
    <g>
      <Shadow rx={20} ry={8} o={0.3} />
      <g className="dg-squish">
        <path d="M-20,0 C-22,-12 -12,-26 0,-26 C12,-26 22,-12 20,0 C10,4 -10,4 -20,0 Z" fill="url(#dg-slime)" stroke="#2e6a1a" strokeWidth={1.4} opacity={0.94} />
        <ellipse cx={-7} cy={-18} rx={6} ry={3.5} fill="#fff" opacity={0.65} />
        <circle cx={8} cy={-8} r={2} fill="#fff" opacity={0.4} />
        <circle cx={-3} cy={-6} r={1.4} fill="#fff" opacity={0.35} />
        <Eye x={-5} y={-13} r={2.3} /><Eye x={5} y={-13} r={2.3} />
        <path d="M-3,-7 Q0,-5 3,-7" stroke="#1d4a10" strokeWidth={1.3} fill="none" />
      </g>
    </g>
  ),
  ogre: look => (
    <g>
      <Shadow rx={26} ry={11} />
      <g className="dg-bob" style={{ animationDuration: '2.6s' }}>
        <path d="M-13,0 L-11,-16 L-3,-16 L-4,0 Z M13,0 L11,-16 L3,-16 L4,0 Z" fill="#6b5a3d" stroke={look.ink} strokeWidth={1.4} />
        <path d="M-20,-14 C-26,-44 26,-44 20,-14 C14,-8 -14,-8 -20,-14 Z" fill="#8c9a5a" stroke={look.ink} strokeWidth={1.5} />
        <path d="M-16,-16 C-10,-12 10,-12 16,-16 L14,-22 L-14,-22 Z" fill="#7b5634" stroke={look.ink} strokeWidth={1.2} />
        <ellipse cx={-6} cy={-34} rx={8} ry={4} fill="#a9b874" opacity={0.6} />
        <path d="M-22,-30 C-30,-26 -30,-16 -26,-12" stroke="#8c9a5a" strokeWidth={7} strokeLinecap="round" fill="none" />
        <path d="M20,-30 L30,-18" stroke="#8c9a5a" strokeWidth={7} strokeLinecap="round" />
        <path d="M27,-14 L40,-48" stroke="#6b4423" strokeWidth={5} strokeLinecap="round" />
        <ellipse cx={39} cy={-48} rx={6} ry={9} fill="#7a4e2a" stroke={look.ink} strokeWidth={1.3} />
        {[[-2, -52], [2, -44], [-2, -42]].map(([dx, dy], i) => <circle key={i} cx={39 + dx} cy={dy} r={1.3} fill="#c9ced6" />)}
        <ellipse cx={0} cy={-46} rx={11} ry={10} fill="#9aaa64" stroke={look.ink} strokeWidth={1.4} />
        <Eye x={-4} y={-48} r={1.9} glow="#ffd04a" /><Eye x={4} y={-48} r={1.9} glow="#ffd04a" />
        <path d="M-7,-52 L-1,-50 M7,-52 L1,-50" stroke={look.ink} strokeWidth={1.6} />
        <path d="M-6,-41 Q0,-38 6,-41" stroke={look.ink} strokeWidth={1.4} fill="none" />
        <path d="M-5,-41 L-4,-45 L-3,-41 M3,-41 L4,-45 L5,-41" fill="#fffbe8" stroke={look.ink} strokeWidth={0.6} />
      </g>
    </g>
  ),
  spider: look => (
    <g>
      <Shadow rx={24} ry={10} />
      <g className="dg-bob" style={{ animationDuration: '1.4s' }}>
        {[-1, 1].flatMap(s => [0, 1, 2, 3].map(k => {
          const a = -12 + k * 6
          return <path key={`${s}${k}`} d={`M${s * 6},${a - 8} Q${s * (20 + k * 2)},${a - 26} ${s * (24 + k * 3)},${a + 8}`} stroke="#2a1d2e" strokeWidth={2.6} fill="none" strokeLinecap="round" />
        }))}
        <ellipse cx={0} cy={-18} rx={13} ry={11} fill="#3a2a40" stroke={look.ink} strokeWidth={1.4} />
        <path d="M-5,-24 L0,-14 L5,-24" stroke="#c2304a" strokeWidth={2.4} fill="none" />
        <ellipse cx={-4} cy={-23} rx={5} ry={2.4} fill="#6d5878" opacity={0.6} />
        <circle cx={0} cy={-6} r={7} fill="#2e2133" stroke={look.ink} strokeWidth={1.3} />
        {[[-3, -7], [3, -7], [-1.5, -4], [1.5, -4]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.3} fill="#ff4a5a" className="dg-twinkle" />)}
      </g>
    </g>
  ),

  // ---- treasure ----
  chest: look => (
    <g>
      <Shadow rx={22} ry={9} />
      <Box u0={-0.2} u1={0.2} v0={-0.13} v1={0.13} z1={12} top="#9a5f2e" left="#a8692f" right="#7a4a22" ink={look.ink} />
      <Box u0={-0.2} u1={0.2} v0={-0.13} v1={0.13} z0={12} z1={20} top="#b8763a" left="#9a5f2e" right="#6c4019" ink={look.ink} />
      {[-0.12, 0.12].map(u => { const a = P(u, 0.13, 0), b = P(u, 0.13, 20), c = P(u, -0.13, 20); return <polyline key={u} points={pts(a, b, c)} fill="none" stroke="url(#dg-gold)" strokeWidth={3} /> })}
      <rect x={-6} y={-6} width={7} height={8} rx={1.5} fill="url(#dg-gold)" stroke={look.ink} strokeWidth={1} transform="skewY(-26.5)" />
      <circle cx={10} cy={-26} r={2} fill="#fff" className="dg-twinkle" />
    </g>
  ),
  mimic: look => (
    <g>
      <Shadow rx={22} ry={9} />
      <g className="dg-bob" style={{ animationDuration: '1.1s' }}>
        <Box u0={-0.2} u1={0.2} v0={-0.13} v1={0.13} z1={12} top="#3a0d14" left="#a8692f" right="#7a4a22" ink={look.ink} />
        <path d="M-16,-8 L-12,-2 L-8,-8 L-4,-1 L0,-8 L4,-1 L8,-8 L12,-2 L16,-8" fill="#fffbe8" stroke={look.ink} strokeWidth={0.8} />
        <path d="M-6,-4 C-2,8 10,10 14,4" stroke="#e0405a" strokeWidth={5} strokeLinecap="round" fill="none" />
        <g transform="rotate(-24 -16 -14)">
          <Box u0={-0.2} u1={0.2} v0={-0.13} v1={0.13} z0={16} z1={24} top="#b8763a" left="#9a5f2e" right="#6c4019" ink={look.ink} />
          <path d="M-14,-26 L-10,-32 L-6,-26 L-2,-32 L2,-26 L6,-32 L10,-26" fill="#fffbe8" stroke={look.ink} strokeWidth={0.8} />
        </g>
        <Eye x={-6} y={-36} r={2.6} glow="#ffef6a" /><Eye x={6} y={-38} r={2.6} glow="#ffef6a" />
      </g>
    </g>
  ),
  hoard: look => (
    <g>
      <Shadow rx={34} ry={14} o={0.3} />
      <path d="M-34,2 C-30,-14 -14,-26 0,-26 C14,-26 30,-14 34,2 C20,10 -20,10 -34,2 Z" fill="url(#dg-gold)" stroke="#7a4f08" strokeWidth={1.5} />
      {Array.from({ length: 22 }, (_, i) => {
        const a = i * 2.39996, r = 4 + (i % 7) * 4
        const x = Math.cos(a) * r * 1.1, y = -10 + Math.sin(a) * r * 0.42 - (24 - r) * 0.35
        return <ellipse key={i} cx={x} cy={y} rx={4.2} ry={2.2} fill={i % 3 ? '#ffd54a' : '#ffe98c'} stroke="#8a5a0a" strokeWidth={0.8} />
      })}
      <path d="M-6,-26 L-8,-36 L-3,-31 L0,-38 L3,-31 L8,-36 L6,-26 Z" fill="url(#dg-gold)" stroke="#7a4f08" strokeWidth={1.2} />
      <circle cx={0} cy={-31} r={1.8} fill="#e0405a" />
      <path d="M16,-12 l4,-6 l4,6 l-4,5 z" fill="#4ad0ff" stroke={look.ink} strokeWidth={0.9} />
      <path d="M-22,-6 l3,-5 l3,5 l-3,4 z" fill="#e0405a" stroke={look.ink} strokeWidth={0.9} />
      <path d="M-14,-2 L-26,-22" stroke="#c9ced6" strokeWidth={2.4} strokeLinecap="round" />
      <path d="M-24,-15 L-19,-19" stroke="url(#dg-gold)" strokeWidth={3} strokeLinecap="round" />
      {[[-10, -22], [14, -18], [4, -6], [-18, -10]].map(([x, y], i) => (
        <path key={i} d={`M${x},${y - 4} L${x + 1},${y - 1} L${x + 4},${y} L${x + 1},${y + 1} L${x},${y + 4} L${x - 1},${y + 1} L${x - 4},${y} L${x - 1},${y - 1} Z`} fill="#fff" className="dg-twinkle" style={{ animationDelay: `${i * 0.37}s` }} />
      ))}
    </g>
  ),
  crystals: look => (
    <g>
      <Shadow rx={22} ry={9} o={0.3} />
      {[[-12, 2, 0.7, -16], [10, 0, 0.8, 14], [-2, 4, 1.1, -4], [4, 8, 0.55, 22], [-16, 8, 0.5, -28]].map(([x, y, s, rot], i) => (
        <g key={i} transform={`translate(${x},${y}) rotate(${rot}) scale(${s})`}>
          <path d="M-7,0 L-7,-30 L0,-42 L7,-30 L7,0 Z" fill={mix(look.accent, '#ffffff', 0.15)} stroke={mix(look.accent, look.ink, 0.6)} strokeWidth={1.4} opacity={0.95} />
          <path d="M0,0 L0,-42 L7,-30 L7,0 Z" fill={mix(look.accent, '#000000', 0.3)} opacity={0.7} />
          <path d="M-4,-6 L-4,-28" stroke="#fff" strokeWidth={1.4} opacity={0.75} />
        </g>
      ))}
    </g>
  ),

  // ---- special ----
  entrance: look => (
    <g>
      <polygon points={pts(P(-0.36, -0.2), P(0.36, -0.2), P(0.36, 0.42), P(-0.36, 0.42))} fill="#0a0706" stroke={look.ink} strokeWidth={1.4} />
      {[0, 1, 2, 3].map(k => <polygon key={k} points={pts(P(-0.32, 0.36 - k * 0.12, -k * 5), P(0.32, 0.36 - k * 0.12, -k * 5), P(0.32, 0.3 - k * 0.12, -k * 5), P(-0.32, 0.3 - k * 0.12, -k * 5))} fill={mix(look.floorB, '#000', 0.15 + k * 0.18)} stroke={look.ink} strokeWidth={0.8} />)}
      <Box u0={-0.44} u1={-0.3} v0={-0.3} v1={-0.16} z1={44} top={look.rockRim} left={look.wallL} right={look.wallR} ink={look.ink} />
      <Box u0={0.3} u1={0.44} v0={-0.3} v1={-0.16} z1={44} top={look.rockRim} left={look.wallL} right={look.wallR} ink={look.ink} />
      {(() => { const a = P(-0.44, -0.16, 44), b = P(0.44, -0.16, 44), c = P(0, -0.16, 62); return <path d={`M${a[0]},${a[1]} Q${c[0]},${c[1] - 14} ${b[0]},${b[1]} L${b[0]},${b[1] - 8} Q${c[0]},${c[1] - 24} ${a[0]},${a[1] - 8} Z`} fill={look.wallL} stroke={look.ink} strokeWidth={1.4} /> })()}
      {(() => { const [x, y] = P(0, -0.16, 58); return <path d={`M${x - 4},${y} L${x},${y - 7} L${x + 4},${y} L${x},${y + 4} Z`} fill={look.accent} stroke={look.ink} strokeWidth={0.8} className="dg-twinkle" /> })()}
      <Flame x={-24} y={-40} s={0.55} />
      <Flame x={24} y={-40} s={0.55} />
    </g>
  ),
  portal: () => (
    <g>
      <ellipse cx={0} cy={0} rx={30} ry={14} fill="#1a0b2e" stroke="#7a3cff" strokeWidth={2.2} />
      <g transform="translate(0,-30) scale(1,1.15)">
        <ellipse cx={0} cy={0} rx={18} ry={26} fill="url(#dg-portal)" stroke="#d9b8ff" strokeWidth={2.4} />
        <g className="dg-spin">
          <path d="M0,-18 A18,18 0 0 1 14,8" stroke="#f2e2ff" strokeWidth={2} fill="none" opacity={0.8} />
          <path d="M0,18 A18,18 0 0 1 -14,-8" stroke="#f2e2ff" strokeWidth={2} fill="none" opacity={0.8} />
          <path d="M-8,-6 A9,9 0 0 1 8,6" stroke="#fff" strokeWidth={1.6} fill="none" opacity={0.6} />
        </g>
      </g>
      {[[-22, -10], [20, -40], [-14, -56], [16, -14]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.8} fill="#e7d0ff" className="dg-rise" style={{ animationDelay: `${i * 0.5}s` }} />)}
    </g>
  ),
  fountain: look => (
    <g>
      <Shadow rx={30} ry={13} />
      <Cyl rx={28} h={10} body={look.wallR} top={look.rockRim} ink={look.ink} />
      <ellipse cx={0} cy={-10} rx={23} ry={10} fill="url(#dg-water)" />
      <ellipse cx={0} cy={-10} rx={14} ry={6} fill="none" stroke="#e6fbff" strokeWidth={1.2} opacity={0.7} className="dg-ripple" />
      <Cyl cy={-10} rx={5} h={20} body={look.wallL} top={look.rockRim} ink={look.ink} />
      <Cyl cy={-30} rx={10} h={4} body={look.wallR} top={look.rockRim} ink={look.ink} />
      <path d="M0,-36 C-4,-46 -12,-40 -14,-26 M0,-36 C4,-46 12,-40 14,-26" stroke="#bff4ff" strokeWidth={2.4} fill="none" className="dg-twinkle" />
      <ellipse cx={-8} cy={-12} rx={5} ry={1.6} fill="#fff" opacity={0.6} />
    </g>
  ),
  altar: look => (
    <g>
      <Shadow rx={26} ry={11} />
      <Box u0={-0.28} u1={0.28} v0={-0.18} v1={0.18} z1={6} top={look.rockRim} left={look.wallL} right={look.wallR} ink={look.ink} />
      <Box u0={-0.22} u1={0.22} v0={-0.12} v1={0.12} z0={6} z1={20} top={mix(look.rockRim, '#fff', 0.2)} left={look.wallL} right={look.wallR} ink={look.ink} />
      <path d="M-14,-24 L14,-24" stroke="#8a1c2c" strokeWidth={0} />
      {(() => { const a = P(-0.22, 0.12, 20), b = P(0.22, 0.12, 20), c = P(0.22, 0.12, 12), d = P(-0.22, 0.12, 12); return <polygon points={pts(a, b, c, d)} fill="#8a1c2c" opacity={0.9} /> })()}
      {[[-12, -26], [12, -26], [0, -32]].map(([x, y], i) => (
        <g key={i}><rect x={x - 2} y={y - 8} width={4} height={8} fill="#f4ecd6" stroke={look.ink} strokeWidth={0.6} /><Flame x={x} y={y - 8} s={0.28} /></g>
      ))}
      <circle cx={0} cy={-46} r={6} fill="url(#dg-glow)" className="dg-pulse" />
    </g>
  ),

  // ---- decor ----
  brazier: look => (
    <g>
      <Shadow rx={16} ry={7} />
      <path d="M-9,0 L-3,-18 M9,0 L3,-18 M0,3 L0,-18" stroke="#3a2f2a" strokeWidth={2.6} strokeLinecap="round" />
      <path d="M-14,-22 C-12,-12 12,-12 14,-22 Z" fill="url(#dg-metal)" stroke={look.ink} strokeWidth={1.3} />
      <ellipse cx={0} cy={-22} rx={14} ry={5} fill="#3a1a0a" stroke={look.ink} strokeWidth={1.2} />
      <ellipse cx={0} cy={-22} rx={10} ry={3.4} fill="#ff6a1a" />
      <Flame x={-3} y={-22} s={0.8} />
      <Flame x={4} y={-21} s={0.65} />
      {[[-4, -50], [5, -58], [0, -66]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.3} fill="#ffcf6b" className="dg-rise" style={{ animationDelay: `${i * 0.6}s` }} />)}
    </g>
  ),
  barrels: look => (
    <g>
      <Shadow rx={30} ry={12} />
      <Box u0={0.0} u1={0.3} v0={-0.36} v1={-0.06} z1={20} top="#b8864a" left="#a0703a" right="#7a5228" ink={look.ink} />
      {(() => { const a = P(0, -0.06, 0), b = P(0.3, -0.06, 20), c = P(0.3, -0.06, 0), d = P(0, -0.06, 20); return <g stroke="#5e3c1a" strokeWidth={1.6}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} /><line x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} /></g> })()}
      <Cyl cx={-12} cy={2} rx={11} h={26} body="#8a5a2c" top="#a8763e" ink={look.ink} bands="#4a4a52" />
      <Cyl cx={8} cy={8} rx={10} h={22} body="#7a4e26" top="#9a6a36" ink={look.ink} bands="#4a4a52" />
    </g>
  ),
  bones: look => (
    <g>
      {[[-14, -2, 20], [10, 4, -30], [2, -8, 70], [16, -10, 10]].map(([x, y, r], i) => (
        <g key={i} transform={`translate(${x},${y}) rotate(${r})`}>
          <path d="M-8,0 L8,0" stroke="#e9e3d2" strokeWidth={2.6} strokeLinecap="round" />
          <circle cx={-9} cy={-1.2} r={1.8} fill="#e9e3d2" /><circle cx={-9} cy={1.2} r={1.8} fill="#e9e3d2" />
          <circle cx={9} cy={-1.2} r={1.8} fill="#e9e3d2" /><circle cx={9} cy={1.2} r={1.8} fill="#e9e3d2" />
        </g>
      ))}
      <g transform="translate(-2,6)">
        <path d="M-8,-4 C-8,-13 8,-13 8,-4 C8,0 5,1 5,3 L-5,3 C-5,1 -8,0 -8,-4 Z" fill="#f2ecdc" stroke={look.ink} strokeWidth={1.2} />
        <ellipse cx={-3.2} cy={-4} rx={2.2} ry={2.6} fill="#1a1410" /><ellipse cx={3.2} cy={-4} rx={2.2} ry={2.6} fill="#1a1410" />
      </g>
      <path d="M14,8 c4,-2 8,0 6,3" stroke="#c9b8a0" strokeWidth={1.2} fill="none" />
    </g>
  ),
  pillar: look => (
    <g>
      <Shadow rx={20} ry={8} />
      <Box u0={-0.2} u1={0.2} v0={-0.2} v1={0.2} z1={6} top={look.rockRim} left={look.wallL} right={look.wallR} ink={look.ink} />
      <Cyl cy={-6} rx={11} h={52} body={`url(#dg-pillar-${look.id})`} top={look.rockRim} ink={look.ink} />
      {[-0.4, 0.1, 0.6].map(k => <line key={k} x1={k * 11} y1={-8} x2={k * 11} y2={-56} stroke={look.ink} strokeWidth={0.8} opacity={0.35} />)}
      <Box u0={-0.22} u1={0.22} v0={-0.22} v1={0.22} z0={58} z1={66} top={mix(look.rockRim, '#fff', 0.15)} left={look.wallL} right={look.wallR} ink={look.ink} />
      {look.topDecor === 'moss' && <path d="M-10,-50 C-8,-40 -12,-30 -9,-22" stroke="#5f9a35" strokeWidth={3} fill="none" strokeLinecap="round" />}
    </g>
  ),
  banner: look => (
    <g>
      <Shadow rx={12} ry={5} />
      <path d="M0,2 L0,-62" stroke="#3a2f2a" strokeWidth={3} strokeLinecap="round" />
      <circle cx={0} cy={-64} r={3} fill="url(#dg-gold)" stroke={look.ink} strokeWidth={0.8} />
      <g className="dg-sway" style={{ transformOrigin: '0px -58px' }}>
        <path d="M1,-58 L24,-52 L24,-22 L13,-28 L1,-24 Z" fill="#b8243a" stroke={look.ink} strokeWidth={1.3} />
        <path d="M1,-58 L24,-52 L24,-48 L1,-54 Z" fill="url(#dg-gold)" />
        <path d="M10,-44 L14,-37 L10,-32 L6,-37 Z" fill="url(#dg-gold)" />
      </g>
    </g>
  ),
  mushrooms: () => (
    <g>
      {[[-12, 4, 0.8], [8, -2, 1.1], [16, 8, 0.6], [-2, 10, 0.55]].map(([x, y, s], i) => (
        <g key={i} transform={`translate(${x},${y}) scale(${s})`}>
          <path d="M-3,0 L-2,-14 L2,-14 L3,0 Z" fill="#eef4e0" />
          <path d="M-12,-12 C-12,-26 12,-26 12,-12 Z" fill="#3fe08a" stroke="#0f5a33" strokeWidth={1.3} />
          <circle cx={-4} cy={-18} r={2} fill="#d6ffe8" /><circle cx={5} cy={-16} r={1.5} fill="#d6ffe8" />
        </g>
      ))}
    </g>
  ),
}

export function Prop({ id, look }: { id: PropId; look: Look }) {
  return DRAW[id](look)
}
