// Heat design T, "Chase Cam": the pseudo-3D road. The camera sits behind the car; `cam` is its position in spaces from the start
// line (a float while the move replays). A thing `d` spaces ahead is drawn at scale Z0/(Z0+d) on a road that narrows to the
// horizon, so the corner gantry stands exactly as many spaces away as the number the rules use. Painted like J's Golden Coast.
import type { ReactNode } from 'react'
import type { HeatState } from '../../../types/heat'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import { C, CarShape, FD, FU, anim, colorOf } from '../j/kit'

export const Z0 = 3.2
export const DMAX = 26
const sc = (d: number) => Z0 / (Z0 + d)
const LANE = [-0.3, 0.3]
const hash = (k: number) => { let a = (k * 2654435761) >>> 0; a ^= a >>> 15; a = Math.imul(a, 2246822519) >>> 0; return (a ^ (a >>> 13)) >>> 0 }

export interface CamProps {
  state: HeatState
  w: number
  h: number
  /** y of the horizon and of the car's base (d = 0) */
  hz: number
  base: number
  mover: string
  cam: number
  /** where the chosen speed would put you (a range when Stress cards are in the plan); the corner line shows what it costs */
  ghost?: { lo: number; mid: number; hi: number; label: string }
  moving?: boolean
}

export function ChaseCam({ state, w, h, hz, base, mover, cam, ghost, moving }: CamProps) {
  const t = HEAT_TRACKS[state.settings.track]
  const me = state.players[mover]
  if (!me || w <= 0) return null
  const hw0 = w * 0.42
  const span = base - hz
  const y = (d: number) => hz + span * sc(d)
  const hwAt = (d: number) => hw0 * sc(d)
  const sBot = (h - hz) / span
  const dBot = Z0 / sBot - Z0

  // corners in view (and just passed, for the bend), and the finish line
  const corners: { idx: number; pos: number; dl: number; limit: number; name: string }[] = []
  for (let lap = Math.floor((cam - 6) / t.spaces); lap <= Math.floor((cam + DMAX) / t.spaces); lap++) {
    t.corners.forEach((c, idx) => {
      const pos = lap * t.spaces + c.at
      const dl = pos - 0.5 - cam
      if (dl > -4 && dl <= DMAX + 2) corners.push({ idx, pos, dl, limit: c.limit, name: c.name })
    })
  }
  const nextIdx = corners.filter((c) => c.dl > -0.3).sort((a, b) => a.dl - b.dl)[0]?.pos
  const bend = (d: number) => corners.reduce((s, c) => {
    const u = Math.max(0, d - c.dl)
    const fade = Math.max(0, Math.min(1, (c.dl + 4) / 3))
    return s + (c.idx % 2 ? -1 : 1) * Math.min(6, 0.035 * u * u) * fade
  }, 0)
  const xc = (d: number) => w / 2 + bend(d) * hwAt(d)
  const lines: number[] = []
  for (let lap = Math.floor((cam - 2) / t.spaces); lap <= Math.floor((cam + DMAX) / t.spaces) + 1; lap++) lines.push(lap * t.spaces + 0.5 - cam)

  const pt = (d: number, a: number) => `${(xc(d) + a * hwAt(d)).toFixed(1)} ${y(d).toFixed(1)}`
  const band = (d0: number, d1: number, a: number, b: number, fill: string, key: string, extra?: object) => (
    <path key={key} d={`M${pt(d0, a)}L${pt(d0, b)}L${pt(d1, b)}L${pt(d1, a)}z`} fill={fill} {...extra} />
  )

  const slices: ReactNode[] = []
  const k0 = Math.floor(cam + dBot - 0.5), k1 = Math.ceil(cam + DMAX + 0.5)
  for (let k = k0; k <= k1; k++) {
    const d0 = Math.max(dBot, k - 0.5 - cam), d1 = Math.min(DMAX, k + 0.5 - cam)
    if (d1 <= d0) continue
    const par = ((k % 2) + 2) % 2
    slices.push(
      band(d0, d1, -60, -1.12, par ? '#A9BC72' : '#9FB468', `gl${k}`),
      band(d0, d1, 1.12, 1.95, par ? '#F6E2AE' : '#EFD59A', `bc${k}`),
      band(d0, d1, 1.95, 2.12, par ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.45)', `fm${k}`),
      band(d0, d1, -1.12, -1, par ? C.coral : C.ivory, `rl${k}`),
      band(d0, d1, 1, 1.12, par ? C.coral : C.ivory, `rr${k}`),
      band(d0, d1, -1, 1, par ? '#4E6377' : '#587083', `rd${k}`),
    )
    if (par) slices.push(band(d0, d1, -0.025, 0.025, 'rgba(255,246,226,.85)', `cl${k}`))
  }

  // painted lines across the road: finish line and corner lines
  const across: ReactNode[] = []
  for (const dl of lines) {
    if (dl < dBot || dl > DMAX) continue
    for (let i = 0; i < 12; i++) {
      const a = -1 + (i * 2) / 12, b = a + 2 / 12
      across.push(band(Math.max(dBot, dl - 0.16), dl + 0.16, a, b, i % 2 ? '#14283A' : '#fff', `fl${dl.toFixed(2)}${i}`))
    }
  }
  const spent = ghost ? ghost.mid : 0
  const cornerLines: ReactNode[] = corners.filter((c) => c.dl > dBot && c.dl <= DMAX).map((c) => {
    const hit = !!ghost && spent > c.dl && spent > c.limit
    const o = (key: string, f: string, d0: number, d1: number) => band(d0, d1, -1.12, 1.12, f, key)
    return (
      <g key={`cl${c.pos}`}>
        {o('a', hit ? 'rgba(255,107,87,.85)' : 'rgba(255,200,87,.8)', Math.max(dBot, c.dl - 0.2), c.dl + 0.2)}
        {Array.from({ length: 14 }, (_, i) => band(Math.max(dBot, c.dl - 0.2), c.dl + 0.2, -1.12 + i * 0.16, -1.12 + i * 0.16 + 0.08, 'rgba(255,255,255,.9)', `s${i}`))}
      </g>
    )
  })

  // the move preview: golden band along my lane up to the ghost, chevrons each space, range ticks
  const lane = LANE[me.lane ? 1 : 0]
  const previews: ReactNode[] = []
  if (ghost && ghost.mid > 0) {
    const gd = Math.min(ghost.mid, DMAX - 0.5)
    previews.push(band(0.7, gd, lane - 0.24, lane + 0.24, 'rgba(255,214,110,.38)', 'gb'))
    for (let i = 1; i < gd - 0.5; i++) {
      const s = sc(i + 0.2), cx = xc(i + 0.2) + lane * hwAt(i + 0.2), cy = y(i + 0.2), z = 20 * s
      previews.push(<path key={`cv${i}`} d={`M${cx - z} ${cy}L${cx} ${cy - z * 0.7}L${cx + z} ${cy}L${cx + z} ${cy + z * 0.3}L${cx} ${cy - z * 0.4}L${cx - z} ${cy + z * 0.3}z`} fill="#FFE9A6" opacity={0.85} className="jc-a" style={anim('jc-flash', 1.1, -i * 0.12)} />)
    }
    if (ghost.hi > ghost.lo) for (const dd of [ghost.lo, ghost.hi]) if (dd > 0 && dd < DMAX) previews.push(band(dd - 0.07, dd + 0.07, lane - 0.34, lane + 0.34, C.goldHi, `rg${dd}`))
  }

  // things standing on the world, drawn far to near
  type Thing = { d: number; node: ReactNode }
  const things: Thing[] = []
  for (let k = k0; k <= k1; k++) {
    const d = k - cam
    if (d < -0.4 || d > DMAX) continue
    const s = sc(d), hh = hash(k)
    if (k % 2 === 0) {
      const x = xc(d) - (1.5 + (hh % 3) * 0.18) * hwAt(d), yy = y(d)
      if (hh % 5 === 0) {
        const bw = 56 * s, bh = 40 * s
        things.push({ d, node: <g key={`h${k}`}><rect x={x - bw / 2} y={yy - bh} width={bw} height={bh} fill={['#FBE3B4', '#F4B98A', '#EE8F70'][hh % 3]} /><path d={`M${x - bw / 2 - 3 * s} ${yy - bh}L${x} ${yy - bh - 20 * s}L${x + bw / 2 + 3 * s} ${yy - bh}z`} fill="#C95B3C" /><rect x={x - 5 * s} y={yy - bh * 0.55} width={10 * s} height={bh * 0.55} fill="#7B3F3A" /></g> })
      } else {
        const th = (62 + (hh % 4) * 6) * s ** 0.95, tw = 15 * s ** 0.95
        things.push({ d, node: <g key={`t${k}`}><ellipse cx={x} cy={yy} rx={tw * 0.9} ry={tw * 0.3} fill="rgba(20,40,30,.3)" /><path d={`M${x} ${yy - th}Q${x + tw} ${yy - th * 0.45} ${x + tw * 0.45} ${yy}L${x - tw * 0.45} ${yy}Q${x - tw} ${yy - th * 0.45} ${x} ${yy - th}z`} fill={hh % 2 ? '#3B5B3A' : '#476B43'} /></g> })
      }
    } else if (hh % 3 !== 0) {
      const x = xc(d) + (1.55 + (hh % 3) * 0.12) * hwAt(d), yy = y(d), z = s ** 0.95
      const col = [C.coral, C.turq, C.gold, C.ivory][hh % 4]
      things.push({ d, node: <g key={`u${k}`}><rect x={x - 1 * z} y={yy - 30 * z} width={2 * z} height={30 * z} fill="#7A5A3C" /><path d={`M${x - 17 * z} ${yy - 28 * z}Q${x} ${yy - 46 * z} ${x + 17 * z} ${yy - 28 * z}z`} fill={col} /><path d={`M${x - 17 * z} ${yy - 28 * z}Q${x - 8 * z} ${yy - 34 * z} ${x} ${yy - 28 * z}z`} fill="rgba(255,255,255,.35)" /></g> })
    }
  }

  const carNode = (id: string, d: number, ghostly?: boolean) => {
    const p = state.players[id]
    const s = sc(d), z = 5.2 * s ** 0.9
    const x = xc(d) + LANE[p.lane ? 1 : 0] * hwAt(d), yy = y(d)
    return (
      <g key={`c${id}${ghostly ? 'g' : ''}`} opacity={ghostly ? 0.62 : 1}>
        <ellipse cx={x} cy={yy - 1} rx={7.2 * z} ry={2.2 * z} fill={ghostly ? 'rgba(255,214,110,.5)' : 'rgba(5,20,34,.4)'} />
        {ghostly && <ellipse cx={x} cy={yy - 1} rx={8 * z} ry={2.6 * z} fill="none" stroke={C.goldHi} strokeWidth={1.6} strokeDasharray="4 3" className="jc-a" style={anim('jc-flash', 1.2)} />}
        <g transform={`translate(${x} ${yy - 5.6 * z}) scale(${z})`}><CarShape color={ghostly ? C.goldHi : colorOf(p.seatIndex)} /></g>
      </g>
    )
  }
  for (const id of state.seatOrder) {
    if (id === mover || !state.players[id]) continue
    const d = state.players[id].dist - cam
    if (d < -0.3 || d >= DMAX) continue
    things.push({ d: d + 0.001, node: carNode(id, d) })
  }
  for (const c of corners) {
    if (c.dl < -0.6 || c.dl > DMAX) continue
    const s = sc(c.dl), sv = s ** 0.62, yl = y(c.dl), cx = xc(c.dl), hw = hwAt(c.dl)
    const top = yl - 118 * sv
    const hot = c.pos === nextIdx
    const heat = ghost ? Math.max(0, ghost.mid - c.limit) : 0
    const crossed = !!ghost && ghost.mid > 0 && ghost.mid > c.dl
    const bw = 112 * sv, bh = 44 * sv
    things.push({
      d: c.dl, node: (
        <g key={`g${c.pos}`}>
          {[-1, 1].map((sd) => <rect key={sd} x={cx + sd * 1.1 * hw - 2.4 * sv} y={top} width={4.8 * sv} height={yl - top} fill="#2A4258" stroke={C.gold} strokeWidth={0.8} />)}
          <rect x={cx - 1.18 * hw} y={top - 4 * sv} width={2.36 * hw} height={9 * sv} rx={3 * sv} fill="#12405F" stroke={C.gold} strokeWidth={1} />
          <g>
            <rect x={cx - bw / 2} y={top + 4 * sv} width={bw} height={bh} rx={9 * sv} fill={C.ivory} stroke={hot ? C.gold : C.goldDeep} strokeWidth={hot ? 2.4 : 1.2} style={hot ? { filter: 'drop-shadow(0 0 6px rgba(255,200,87,.9))' } : undefined} />
            <circle cx={cx - bw / 2 + 22 * sv} cy={top + 4 * sv + bh / 2} r={16.5 * sv} fill="#fff" stroke={crossed && heat ? C.coralDeep : C.coral} strokeWidth={4.2 * sv} />
            <text x={cx - bw / 2 + 22 * sv} y={top + 4 * sv + bh / 2 + 7 * sv} textAnchor="middle" fontFamily={FD} fontStyle="italic" fontWeight={800} fontSize={20 * sv} fill={C.ink}>{c.limit}</text>
            {sv > 0.5 && <text x={cx - bw / 2 + 43 * sv} y={top + 4 * sv + bh / 2 + 4 * sv} fontFamily={FD} fontStyle="italic" fontWeight={800} fontSize={11.5 * sv} fill={C.ink}>{c.name.length > 10 ? c.name.slice(0, 9) + '…' : c.name}</text>}
          </g>
          {crossed && (
            <g>
              <rect x={cx - 34 * sv} y={top + 4 * sv + bh + 4 * sv} width={68 * sv} height={19 * sv} rx={10 * sv} fill={heat ? C.coralDeep : C.green} stroke="#fff" strokeWidth={1.2} />
              <text x={cx} y={top + 4 * sv + bh + 17.6 * sv} textAnchor="middle" fontFamily={FU} fontWeight={900} fontSize={12 * Math.max(sv, 0.75)} fill="#fff">{heat ? `−${heat} Heat` : 'free'}</text>
            </g>
          )}
        </g>
      ),
    })
  }
  if (ghost && ghost.mid > 0) things.push({ d: Math.min(ghost.mid, DMAX - 0.5) + 0.002, node: carNode(mover + '', Math.min(ghost.mid, DMAX - 0.5), true) })
  things.push({ d: 0.0005, node: carNode(mover, 0) })
  things.sort((a, b) => b.d - a.d)

  const gd = ghost && ghost.mid > 0 ? Math.min(ghost.mid, DMAX - 0.5) : 0
  const gx = xc(gd) + lane * hwAt(gd), gy = y(gd) - 12.5 * 5.2 * sc(gd) ** 0.9 - 8
  const vx = xc(DMAX)
  const streaks: ReactNode[] = []
  if (moving) for (let i = 0; i < 16; i++) {
    const a = ((i * 137.5) % 360) * Math.PI / 180, ph = (cam * 0.35 + i / 16) % 1, r0 = 30 + ph * ph * w * 0.7, r1 = r0 + 14 + ph * 70
    const dx = Math.cos(a), dy = Math.sin(a) * 0.5
    if (dy < -0.05) continue
    streaks.push(<line key={i} x1={vx + dx * r0} y1={hz + 20 + dy * r0 * 0.9} x2={vx + dx * r1} y2={hz + 20 + dy * r1 * 0.9} stroke="#fff" strokeOpacity={0.5 * ph} strokeWidth={1.6} strokeLinecap="round" />)
  }

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: 'absolute', left: 0, top: 0, display: 'block' }} aria-hidden>
      <defs>
        <linearGradient id="tz-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FFD9A0" stopOpacity=".9" /><stop offset="1" stopColor="#FFD9A0" stopOpacity="0" /></linearGradient>
      </defs>
      {slices}
      <rect x={0} y={hz} width={w} height={span * 0.4} fill="url(#tz-haze)" />
      {across}{cornerLines}{previews}
      {things.map((o) => o.node)}
      {streaks}
      {ghost && ghost.mid > 0 && (
        <g>
          <rect x={gx - 34} y={gy - 12} width={68} height={22} rx={11} fill={C.gold}stroke="#fff" strokeWidth={1.2} />
          <text x={gx} y={gy + 3.6} textAnchor="middle" fontFamily={FU} fontWeight={900} fontSize={12.5} fill={C.ink}>{ghost.label}</text>
        </g>
      )}
    </svg>
  )
}
