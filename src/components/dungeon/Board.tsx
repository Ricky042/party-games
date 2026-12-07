// The dungeon builder's board: the dungeon as an isometric diorama floating in the dark. Rock is drawn as blocks;
// a block standing in front of a room is cut down (a dollhouse cutaway) so the room stays in view. Every cell is a
// <g data-cell>, so the screen finds the cell under a finger with elementFromPoint.
import type { ReactElement } from 'react'
import type { Cell } from './model'
import { N, viewToWorld, idx } from './model'
import type { Look } from './looks'
import { mix } from './looks'
import { Prop, propLight } from './props'

const WALL = 58, CUT = 13, SLAB = 62
const C = (i: number, j: number, z = 0): [number, number] => [(i - j) * 50, (i + j) * 25 - z]
const pts = (...ps: [number, number][]) => ps.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
const hash = (x: number, y: number, k = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s) }
const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

export const VIEWBOX = '-362 -92 724 545'

function Defs({ look, lightColors }: { look: Look; lightColors: string[] }) {
  return (
    <defs>
      <linearGradient id="dg-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff2a8" /><stop offset="0.45" stopColor="#ffcf3a" /><stop offset="1" stopColor="#c07a10" /></linearGradient>
      <linearGradient id="dg-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f2f5fa" /><stop offset="0.5" stopColor="#9aa4b2" /><stop offset="1" stopColor="#4a5260" /></linearGradient>
      <linearGradient id="dg-fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff4a12" /><stop offset="0.55" stopColor="#ffa22a" /><stop offset="1" stopColor="#ffe46a" /></linearGradient>
      <radialGradient id="dg-slime" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stopColor="#d6ff9a" /><stop offset="0.6" stopColor="#6fd43a" /><stop offset="1" stopColor="#3a8a1e" /></radialGradient>
      <radialGradient id="dg-portal" cx="0.5" cy="0.5" r="0.6"><stop offset="0" stopColor="#ffffff" /><stop offset="0.25" stopColor="#e2c4ff" /><stop offset="0.6" stopColor="#8a3cff" /><stop offset="1" stopColor="#2a0a5a" /></radialGradient>
      <radialGradient id="dg-water" cx="0.5" cy="0.4" r="0.7"><stop offset="0" stopColor="#d8fbff" /><stop offset="0.5" stopColor="#5fd4f2" /><stop offset="1" stopColor="#1e7fa8" /></radialGradient>
      <radialGradient id="dg-void" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor="#000" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
      <radialGradient id="dg-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor={look.light} stopOpacity="0.9" /><stop offset="0.4" stopColor={look.light} stopOpacity="0.32" /><stop offset="1" stopColor={look.light} stopOpacity="0" /></radialGradient>
      {lightColors.map(c => (
        <radialGradient key={c} id={`dg-glow-${c.slice(1)}`} cx="0.5" cy="0.5" r="0.5"><stop offset="0" stopColor={c} stopOpacity="0.75" /><stop offset="0.45" stopColor={c} stopOpacity="0.22" /><stop offset="1" stopColor={c} stopOpacity="0" /></radialGradient>
      ))}
      <linearGradient id={`dg-pillar-${look.id}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={look.wallL} /><stop offset="0.35" stopColor={mix(look.wallL, '#ffffff', 0.18)} /><stop offset="1" stopColor={look.wallR} /></linearGradient>
      <linearGradient id="dg-slabL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={look.slabL} /><stop offset="1" stopColor={mix(look.slabL, '#000', 0.6)} /></linearGradient>
      <linearGradient id="dg-slabR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={look.slabR} /><stop offset="1" stopColor={mix(look.slabR, '#000', 0.6)} /></linearGradient>
    </defs>
  )
}

/** The earth the dungeon sits on: the two outer faces of the island, with a ragged underside and roots. */
function Slab({ look }: { look: Look }) {
  const ragged = (a: [number, number], b: [number, number], k: number) => {
    const out: [number, number][] = []
    for (let s = 0; s <= 14; s++) {
      const t = s / 14
      const p = lerp(a, b, t)
      const edge = s === 0 || s === 14
      out.push([p[0], p[1] + SLAB + (edge ? 0 : 6 + hash(s, k) * 22 + (s % 3 === 0 ? 14 : 0))])
    }
    return out
  }
  const fl = C(0, N), br = C(N, N), fr = C(N, 0)
  const left = [fl, br, ...ragged(fl, br, 1).reverse()]
  const right = [br, fr, ...ragged(br, fr, 2).reverse()]
  const roots: ReactElement[] = []
  for (let k = 0; k < 9; k++) {
    const onLeft = k % 2 === 0
    const t = 0.1 + hash(k, 9) * 0.8
    const p = onLeft ? lerp(fl, br, t) : lerp(br, fr, t)
    const len = 18 + hash(k, 3) * 34
    roots.push(<path key={k} d={`M${p[0]},${p[1] + SLAB - 4} q${hash(k, 5) * 10 - 5},${len * 0.5} ${hash(k, 6) * 12 - 6},${len}`} stroke={look.roots} strokeWidth={2.2} fill="none" strokeLinecap="round" opacity={look.id === 'forge' ? 0.9 : 0.75} />)
  }
  const strata = [0.3, 0.62].map(f => (
    <g key={f} stroke={look.ink} strokeOpacity={0.35} strokeWidth={1.2} fill="none">
      <polyline points={pts(...[0, 0.25, 0.5, 0.75, 1].map(t => { const p = lerp(fl, br, t); return [p[0], p[1] + SLAB * f + Math.sin(t * 9) * 3] as [number, number] }))} />
      <polyline points={pts(...[0, 0.25, 0.5, 0.75, 1].map(t => { const p = lerp(br, fr, t); return [p[0], p[1] + SLAB * f + Math.cos(t * 9) * 3] as [number, number] }))} />
    </g>
  ))
  return (
    <g>
      <ellipse cx={0} cy={C(N, N)[1] + 110} rx={300} ry={40} fill={look.light} opacity={0.07} />
      {roots}
      <polygon points={pts(...left)} fill="url(#dg-slabL)" stroke={look.ink} strokeWidth={1.6} strokeLinejoin="round" />
      <polygon points={pts(...right)} fill="url(#dg-slabR)" stroke={look.ink} strokeWidth={1.6} strokeLinejoin="round" />
      {strata}
      {look.id === 'forge' && [0.2, 0.55, 0.8].map(t => { const p = lerp(fl, br, t); return <path key={t} d={`M${p[0]},${p[1] + 8} l4,14 l-3,10 l5,16`} stroke="#ff6a1f" strokeWidth={2} fill="none" className="dg-pulse" /> })}
    </g>
  )
}

function bricks(a: [number, number], b: [number, number], h: number, mortar: string, k: number): ReactElement {
  const rows: ReactElement[] = []
  const rowH = 10.5
  for (let r = 0, z = rowH; z < h - 1; r++, z += rowH) {
    const p = [a[0], a[1] - z] as [number, number], q = [b[0], b[1] - z] as [number, number]
    rows.push(<line key={`r${r}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />)
  }
  for (let r = 0, z0 = 0; z0 < h - 1; r++, z0 += rowH) {
    const z1 = Math.min(h, z0 + rowH)
    for (let t = r % 2 ? 0.5 : 0.25 + (hash(k, r) - 0.5) * 0.08; t < 1; t += 0.5) {
      const m = lerp(a, b, t)
      rows.push(<line key={`v${r}${t}`} x1={m[0]} y1={m[1] - z0} x2={m[0]} y2={m[1] - z1} />)
    }
  }
  return <g stroke={mortar} strokeWidth={1.3} strokeOpacity={0.85}>{rows}</g>
}

type Light = { x: number; y: number; r: number; color: string }

function RockCell({ vx, vy, h, look, faceU, faceV, lights, world }: { vx: number; vy: number; h: number; look: Look; faceU: 'room' | 'edge' | 'rock'; faceV: 'room' | 'edge' | 'rock'; lights: Light[]; world: number }) {
  const cut = h < WALL
  const a = C(vx, vy + 1), b = C(vx + 1, vy + 1), c = C(vx + 1, vy)
  const faceFill = (kind: string, lit: boolean) => kind === 'room' ? (lit ? look.wallL : look.wallR) : kind === 'edge' ? (lit ? look.cliffL : look.cliffR) : mix(lit ? look.cliffL : look.cliffR, '#000', 0.25)
  const top = [C(vx, vy, h), C(vx + 1, vy, h), C(vx + 1, vy + 1, h), C(vx, vy + 1, h)] as [number, number][]
  const decor: ReactElement[] = []
  const wx = world % N, wy = Math.floor(world / N)
  if (!cut) {
    const ctr = C(vx + 0.5, vy + 0.5, h)
    if (look.topDecor === 'crystal' && hash(wx, wy, 1) < 0.35) {
      decor.push(<g key="cr" transform={`translate(${ctr[0] + (hash(wx, wy, 2) - 0.5) * 30},${ctr[1]}) scale(0.5)`}>
        {[[-6, 0, -12], [5, 2, 10], [0, 4, 0]].map(([x, y, r], i) => <g key={i} transform={`translate(${x},${y}) rotate(${r})`}><path d="M-6,0 L-6,-26 L0,-36 L6,-26 L6,0 Z" fill={look.accent} stroke={look.ink} strokeWidth={1.6} opacity={0.92} /><path d="M0,0 L0,-36 L6,-26 L6,0Z" fill="#000" opacity={0.25} /></g>)}
      </g>)
      lights.push({ x: ctr[0], y: ctr[1] - 10, r: 60, color: look.accent })
    }
    if (look.topDecor === 'moss') {
      decor.push(<g key="moss" fill="#5f9a35" stroke={look.ink} strokeWidth={0.8}>
        {[0, 1, 2].filter(k => hash(wx, wy, k + 3) < 0.6).map(k => { const p = C(vx + 0.2 + hash(wx, wy, k) * 0.6, vy + 0.2 + hash(wy, wx, k) * 0.6, h); return <ellipse key={k} cx={p[0]} cy={p[1]} rx={9 + k * 3} ry={4 + k} fill={k % 2 ? '#6fae3e' : '#4f8a2c'} /> })}
      </g>)
      if (faceV === 'room' && hash(wx, wy, 7) < 0.6) { const p = lerp(C(vx, vy + 1, h), C(vx + 1, vy + 1, h), 0.3 + hash(wx, wy, 8) * 0.4); decor.push(<path key="vine" d={`M${p[0]},${p[1]} q-4,14 2,24 q4,8 -2,18`} stroke="#4f8a2c" strokeWidth={2.4} fill="none" strokeLinecap="round" />) }
    }
    if (look.topDecor === 'lava' && hash(wx, wy, 4) < 0.55) {
      const p = C(vx + 0.25, vy + 0.3, h), q = C(vx + 0.55, vy + 0.5, h), r = C(vx + 0.7, vy + 0.8, h)
      decor.push(<polyline key="lava" points={pts(p, q, r)} stroke="#ff6a1f" strokeWidth={2.6} fill="none" className="dg-pulse" strokeLinecap="round" />)
      lights.push({ x: q[0], y: q[1], r: 40, color: '#ff6a1f' })
    }
    if (look.topDecor === 'snow') {
      decor.push(<path key="lip" d={`M${top[3][0]},${top[3][1]} L${top[2][0]},${top[2][1]} L${top[1][0]},${top[1][1]} L${top[1][0]},${top[1][1] + 4} q-12,7 -20,3 q-14,10 -30,6 L${top[2][0]},${top[2][1] + 5} q-10,6 -22,0 q-14,3 -28,-2 Z`} fill="#ffffff" opacity={0.95} />)
    }
  }
  // a torch on some walls that face a room
  const torches: ReactElement[] = []
  const addTorch = (p: [number, number], q: [number, number], k: number) => {
    if (cut || hash(wx, wy, k) > 0.24) return
    const m = lerp(p, q, 0.5)
    const y = m[1] - h * 0.55
    torches.push(<g key={`t${k}`}><path d={`M${m[0] - 3},${y + 7} L${m[0]},${y} L${m[0] + 3},${y + 7} Z`} fill="#3a2f2a" stroke={look.ink} strokeWidth={1} /><g transform={`translate(${m[0]},${y}) scale(0.42)`}><g className="dg-flick"><path d="M0,0 C-9,-6 -8,-16 -2,-24 C-2,-17 3,-17 2,-30 C10,-20 12,-8 0,0 Z" fill="url(#dg-fire)" /><path d="M0,-1 C-4,-5 -4,-11 0,-16 C1,-11 5,-8 0,-1 Z" fill="#fff6c2" /></g></g></g>)
    lights.push({ x: m[0], y: y - 6, r: 70, color: look.light })
  }
  if (faceV === 'room') addTorch(a, b, 11)
  if (faceU === 'room') addTorch(b, c, 12)
  return (
    <g>
      <polygon points={pts(a, b, [b[0], b[1] - h], [a[0], a[1] - h])} fill={faceFill(faceV, true)} stroke={look.ink} strokeWidth={1.5} strokeLinejoin="round" />
      {faceV === 'room' && h > 14 && bricks(a, b, h, look.mortar, world)}
      {faceV === 'edge' && <line x1={a[0]} y1={a[1] - h * 0.5} x2={b[0]} y2={b[1] - h * 0.5 + (hash(wx, wy, 1) - 0.5) * 6} stroke={look.ink} strokeOpacity={0.35} strokeWidth={1.2} />}
      <polygon points={pts(b, c, [c[0], c[1] - h], [b[0], b[1] - h])} fill={faceFill(faceU, false)} stroke={look.ink} strokeWidth={1.5} strokeLinejoin="round" />
      {faceU === 'room' && h > 14 && bricks(b, c, h, mix(look.mortar, '#000', 0.2), world + 50)}
      {faceU === 'edge' && <line x1={b[0]} y1={b[1] - h * 0.45} x2={c[0]} y2={c[1] - h * 0.5} stroke={look.ink} strokeOpacity={0.35} strokeWidth={1.2} />}
      <polygon points={pts(...top)} fill={cut ? mix(look.rockTop, look.ink, 0.35) : look.rockTop} stroke={look.ink} strokeWidth={1.5} strokeLinejoin="round" />
      {!cut && <polyline points={pts(top[3], top[0], top[1])} stroke={look.rockRim} strokeWidth={2.4} fill="none" strokeLinecap="round" />}
      {!cut && hash(wx, wy, 9) < 0.5 && (() => { const p = C(vx + 0.3 + hash(wx, wy, 2) * 0.4, vy + 0.3 + hash(wx, wy, 3) * 0.4, h); return <path d={`M${p[0] - 8},${p[1]} l6,-2 l4,3 l6,-1`} stroke={look.ink} strokeOpacity={0.4} strokeWidth={1.2} fill="none" /> })()}
      {cut && [0, 1, 2, 3].map(k => { const p = C(vx + 0.2 + hash(wx, wy, k) * 0.6, vy + 0.2 + hash(wy, wx, k) * 0.6, h); return <ellipse key={k} cx={p[0]} cy={p[1]} rx={3 + hash(k, wx) * 3} ry={1.8} fill={look.rockRim} opacity={0.55} /> })}
      {decor}
      {torches}
    </g>
  )
}

function FloorCell({ vx, vy, look, backU, backV, world }: { vx: number; vy: number; look: Look; backU: boolean; backV: boolean; world: number }) {
  const wx = world % N, wy = Math.floor(world / N)
  const stones: ReactElement[] = []
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const t = hash(wx * 2 + i, wy * 2 + j)
    const fill = mix(look.floorA, look.floorB, t)
    const inset = 0.03
    stones.push(<polygon key={`${i}${j}`} points={pts(C(vx + i / 2 + inset, vy + j / 2 + inset), C(vx + (i + 1) / 2 - inset, vy + j / 2 + inset), C(vx + (i + 1) / 2 - inset, vy + (j + 1) / 2 - inset), C(vx + i / 2 + inset, vy + (j + 1) / 2 - inset))} fill={fill} />)
  }
  const crack = hash(wx, wy, 5) < 0.35 && (() => { const p = C(vx + 0.15 + hash(wx, wy, 6) * 0.3, vy + 0.2 + hash(wx, wy, 7) * 0.5); return <path d={`M${p[0]},${p[1]} l8,3 l3,6 l9,1`} stroke={look.seam} strokeWidth={1} fill="none" /> })()
  const corner = [C(vx, vy), C(vx + 1, vy), C(vx + 1, vy + 1), C(vx, vy + 1)] as [number, number][]
  return (
    <g>
      <polygon points={pts(...corner)} fill={look.seam} stroke={look.ink} strokeWidth={1} />
      {stones}
      {crack}
      {look.id === 'forge' && hash(wx, wy, 8) < 0.3 && (() => { const p = C(vx + 0.5, vy + 0.06), q = C(vx + 0.5, vy + 0.94); return <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#ff6a1f" strokeWidth={1.6} className="dg-pulse" /> })()}
      {look.id === 'ruins' && hash(wx, wy, 9) < 0.45 && (() => { const p = C(vx + 0.75, vy + 0.25); return <g><path d={`M${p[0]},${p[1]} l-3,-7 M${p[0] + 3},${p[1]} l2,-8 M${p[0] - 4},${p[1] + 1} l-6,-5`} stroke="#6fae3e" strokeWidth={1.8} strokeLinecap="round" /></g> })()}
      {look.id === 'frost' && hash(wx, wy, 9) < 0.4 && (() => { const p = C(vx + 0.3, vy + 0.6); return <ellipse cx={p[0]} cy={p[1]} rx={14} ry={5} fill="#ffffff" opacity={0.55} /> })()}
      {/* shade where a wall stands behind */}
      {backU && <polygon points={pts(C(vx, vy), C(vx, vy + 1), C(vx + 0.3, vy + 1), C(vx + 0.3, vy))} fill="#000" opacity={0.28} />}
      {backV && <polygon points={pts(C(vx, vy), C(vx + 1, vy), C(vx + 1, vy + 0.3), C(vx, vy + 0.3))} fill="#000" opacity={0.28} />}
    </g>
  )
}

export function Board({ cells, look, rot, wallsUp, fresh, cascade }: { cells: Cell[]; look: Look; rot: number; wallsUp: boolean; fresh: (c: Cell) => boolean; cascade: boolean }) {
  const at = (vx: number, vy: number): Cell | null => {
    if (vx < 0 || vy < 0 || vx >= N || vy >= N) return null
    const [wx, wy] = viewToWorld(vx, vy, rot)
    return cells[idx(wx, wy)]
  }
  const lights: Light[] = []
  const order: [number, number][] = []
  for (let s = 0; s <= 2 * (N - 1); s++) for (let vx = 0; vx < N; vx++) { const vy = s - vx; if (vy >= 0 && vy < N) order.push([vx, vy]) }
  const tiles = order.map(([vx, vy]) => {
    const [wx, wy] = viewToWorld(vx, vy, rot)
    const world = idx(wx, wy)
    const c = cells[world]
    const isFresh = fresh(c)
    const delay = isFresh && cascade ? { animationDelay: `${(vx + vy) * 45}ms` } : undefined
    let body: ReactElement
    if (!c.dug) {
      const behindRoom = !!(at(vx - 1, vy)?.dug || at(vx, vy - 1)?.dug)
      const h = !wallsUp && behindRoom ? CUT : WALL
      const ghost = wallsUp && behindRoom
      const kind = (n: Cell | null) => (n === null ? 'edge' : n.dug ? 'room' : 'rock') as 'room' | 'edge' | 'rock'
      body = (
        <g key={`r${c.stamp}`} className={isFresh ? 'dg-raise' : undefined} style={ghost ? { ...delay, opacity: 0.42 } : delay}>
          {/* called, not mounted, so its torches add their light before the light layer is drawn */}
          {RockCell({ vx, vy, h, look, faceU: kind(at(vx + 1, vy)), faceV: kind(at(vx, vy + 1)), lights, world })}
        </g>
      )
    } else {
      const ctr = C(vx + 0.5, vy + 0.5)
      const light = c.prop ? propLight(c.prop, look) : null
      if (light) lights.push({ x: ctr[0], y: ctr[1] + light.y, r: light.r, color: light.color })
      body = (
        <g>
          <FloorCell vx={vx} vy={vy} look={look} backU={at(vx - 1, vy)?.dug === false} backV={at(vx, vy - 1)?.dug === false} world={world} />
          {isFresh && !c.prop && <g key={`d${c.stamp}`}>{[0, 1, 2, 3, 4, 5].map(k => <rect key={k} x={ctr[0] - 4} y={ctr[1] - 30} width={6 + (k % 3) * 2} height={5 + (k % 2) * 2} rx={1} fill={k % 2 ? look.rockTop : look.cliffL} stroke={look.ink} strokeWidth={0.8} className="dg-debris" style={{ ['--dx' as string]: `${(k - 2.5) * 16}px`, ['--dy' as string]: `${-18 - (k % 3) * 12}px` }} />)}</g>}
          {isFresh && <ellipse key={`ring${c.stamp}`} cx={ctr[0]} cy={ctr[1]} rx={46} ry={23} fill="none" stroke={look.accent} strokeWidth={3} className="dg-ring" />}
          {c.prop && (
            <g transform={`translate(${ctr[0]},${ctr[1]})`}>
              <g key={`p${c.stamp}`} className={isFresh ? 'dg-drop' : undefined} style={delay}><Prop id={c.prop} look={look} /></g>
            </g>
          )}
        </g>
      )
    }
    return <g key={world} data-cell={world}>{body}</g>
  })
  const lightColors = Array.from(new Set(lights.map(l => l.color)))
  return (
    <svg viewBox={VIEWBOX} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ display: 'block', overflow: 'visible', touchAction: 'none' }}>
      <Defs look={look} lightColors={lightColors} />
      <Slab look={look} />
      {tiles}
      <g style={{ pointerEvents: 'none', mixBlendMode: 'screen' }}>
        {lights.map((l, i) => <circle key={i} cx={l.x} cy={l.y} r={l.r} fill={`url(#dg-glow-${l.color.slice(1)})`} className="dg-pulse" style={{ animationDelay: `${(i % 5) * 0.31}s` }} />)}
      </g>
    </svg>
  )
}
