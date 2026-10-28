// Duel for Middle-earth: where the map beats play (MAP_BEATS.md: the choice sheet's geometry, no buttons). After your
// own map choice it stays; for every other map event it rises (with an ember edge for the other player's). Round 3
// (final_A/lotr/v3/motion/beats7.js, "pieces", the user's pick): units stand on the map as pieces; they drop in (M6),
// march to meet and knock each other over (M7), are picked up and carried along the trail (M50 = M8), hop out of a
// Landmark's keep (M5); a Region changing hands is washed in its new holder's colour and its flag changes (M51 = M36).
import { useEffect, useLayoutEffect, useRef } from 'react'
import { MARKS } from './marks'
import type { ReactNode } from 'react'
import type { LotrState, Region } from '../../types/lotr'
import { LANDMARKS, REGIONS } from '../../data/lotrCards'
import { opponentOf } from '../../utils/lotrLogic'
import { AMB, EMB, INK, mapCol } from './Card'
import { LandmarkScene } from './art'
import { Mark } from './Parts'
import { COAST, FILLS, MapV2, PIECE, RG, VB, flagStyle, mapFit, pieceHtml, pieceSpots } from './MapV2'
import type { Board as ViewBoard } from './MapV2'
import { Head, Note, Panel } from './Sheet'
import { T, an, reduced } from './motion'
import type { Frame } from './frame'



export interface Board { units: LotrState['units']; fortresses: LotrState['fortresses'] }

export type MapAnim =
  | { kind: 'units'; by: string; region: Region; amount: number; fought: number; key: number }
  | { kind: 'move'; by: string; from: Region; to: Region; fought: number; key: number }
  | { kind: 'remove'; by: string; region: Region; what: 'unit' | 'fortress'; key: number }
  | { kind: 'landmark'; by: string; id: string; region: Region; units: number; fought: number; key: number }
  | { kind: 'fortress'; by: string; region: Region; key: number }

export interface SheetState {
  mode: 'stay' | 'rise'
  theirs: boolean
  lead: ReactNode
  title: string
  sub: string
  note: ReactNode
  pressed?: string
  closing: boolean
  key: number
}

/** The board after a map beat. */
export function applyToBoard(b: Board, a: MapAnim, enemyOf: (pid: string) => string): Board {
  const units = JSON.parse(JSON.stringify(b.units)) as Board['units']
  const fortresses = JSON.parse(JSON.stringify(b.fortresses)) as Board['fortresses']
  const set = (r: Region, pid: string, n: number) => { if (n > 0) units[r][pid] = n; else delete units[r][pid] }
  const get = (r: Region, pid: string) => units[r]?.[pid] ?? 0
  const arrive = (by: string, r: Region, n: number) => {
    const e = enemyOf(by), lost = Math.min(get(r, by) + n, get(r, e))
    set(r, by, get(r, by) + n - lost); set(r, e, get(r, e) - lost)
  }
  if (a.kind === 'units') arrive(a.by, a.region, a.amount)
  if (a.kind === 'move') { set(a.from, a.by, get(a.from, a.by) - 1); arrive(a.by, a.to, 1) }
  if (a.kind === 'remove') {
    const e = enemyOf(a.by)
    if (a.what === 'unit') set(a.region, e, get(a.region, e) - 1)
    else fortresses[a.region] = fortresses[a.region].filter(id => id !== e)
  }
  if (a.kind === 'fortress' || a.kind === 'landmark') { if (!fortresses[a.region].includes(a.by)) fortresses[a.region] = [...fortresses[a.region], a.by] }
  if (a.kind === 'landmark' && a.units) arrive(a.by, a.region, a.units)
  return { units, fortresses }
}

const present = (b: Board, pid: string, r: Region) => (b.units[r]?.[pid] ?? 0) > 0 || b.fortresses[r].includes(pid)
/** Who this phone shows holding a Region: you whenever you are present (boardOf), else them, else no one. */
const holderOf = (b: Board, r: Region, me: string, them: string) => (present(b, me, r) ? me : present(b, them, r) ? them : '')

/**
 * The Region's new holder as this phone shows it, if a beat changes it (M51), else null. A fortress Priya adds where
 * your units stand changes nothing.
 */
export function newHolder(before: Board, after: Board, r: Region, me: string, them: string): string | null {
  const was = holderOf(before, r, me, them), now = holderOf(after, r, me, them)
  return was !== now && now ? now : null
}

// ── the timeline (beats7.js), shared by the beat and by the queue that waits for it ─────────────────────────────
const DROP = 340, DROP_GAP = 130, ATT_GAP = 120, FIGHT_START = 560
/** a pair marches in (180) and both tip over (440 from the meeting, the next pair 260 after) */
const PAIR = 180 + 260
const BAND = 620, WASH = 620, FLAG = 520
const MOVE_D = 900, MOVE_SET = 440 + MOVE_D
const LM_HOP = 1120

interface Plan { end: number; band: number | null; hands: boolean; empties: Region | null; total: number; fightAt: number | null; pairs: number }

function planOf(a: MapAnim, before: Board, after: Board, me: string, them: string): Plan {
  const target = a.kind === 'move' ? a.to : a.region
  const hands = !!newHolder(before, after, target, me, them)
  const emptyOf = (r: Region) => (holderOf(before, r, me, them) && !holderOf(after, r, me, them) ? r : null)
  const empties = a.kind === 'move' ? emptyOf(a.from) ?? emptyOf(a.to) : emptyOf(a.region)
  const pairs = 'fought' in a ? Math.min(a.fought, 6) : 0
  let end = 0, band: number | null = null, fightAt: number | null = null
  switch (a.kind) {
    case 'units':
      if (pairs) { fightAt = FIGHT_START; end = FIGHT_START + pairs * PAIR + 200 + 300 } else end = 200 + DROP_GAP * (Math.min(a.amount, 6) - 1) + DROP
      band = end + 30
      break
    case 'move':
      if (pairs) { fightAt = MOVE_SET + 300; end = fightAt + pairs * PAIR + 200 + 300 } else end = MOVE_SET + 220
      break
    case 'landmark': {
      const hop = LM_HOP + 120 * Math.max(0, Math.min(a.units + unitsBy(before, a.region, a.by), 6) - 1) + 320
      if (pairs) { fightAt = hop + 100; end = fightAt + pairs * PAIR + 200 + 300 } else end = hop
      band = Math.max(1600, end)
      break
    }
    case 'fortress': end = 300; break
    case 'remove': end = 360; break
  }
  let total = band != null ? band + BAND : end
  if (hands) total = Math.max(total, end + 100 + WASH, end + 200 + FLAG)
  if (empties) total = Math.max(total, end + 360, end + BAND)
  return { end, band, hands, empties, total, fightAt, pairs }
}
const unitsBy = (b: Board, r: Region, pid: string) => b.units[r]?.[pid] ?? 0

/** How long a map beat takes. */
export function mapBeatMs(a: MapAnim, before: Board, after: Board, me: string, them: string): number {
  return reduced() ? 240 : planOf(a, before, after, me, them).total
}

function toView(st: LotrState, me: string, b: Board): ViewBoard {
  const them = opponentOf(st, me)
  const v: ViewBoard = {}
  for (const r of REGIONS) {
    const mine = present(b, me, r), theirs = present(b, them, r)
    if (!mine && !theirs) { v[r] = {}; continue }
    const holder = mine ? me : them, other = mine ? them : me
    v[r] = { o: mine ? 'me' : 'them', u: b.units[r]?.[holder] ?? 0, f: b.fortresses[r].includes(holder),
      ...(mine && theirs ? { them: { u: b.units[r]?.[other] ?? 0, f: b.fortresses[r].includes(other) } } : {}) }
  }
  return v
}

interface Box { x: number; y: number; w: number; h: number }
interface Pc { el: HTMLElement; fig: () => HTMLElement | null; sh: () => HTMLElement | null; bx: number; by: number; x: number; y: number }

/** The map playing one beat over `board` (the board before it); `still` once it has played (the hold). */
export function BeatMapV2({ st, me, board, anim, still, x, y, w, h }: {
  st: LotrState; me: string; board: Board; anim: MapAnim | null; still: boolean; x: number; y: number; w: number; h: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const mySide = st.players[me]?.side ?? 'fellowship'
  const them = opponentOf(st, me)
  const focus: Region[] = !anim ? [] : anim.kind === 'move' ? [anim.from, anim.to] : [anim.region]
  const target = !anim ? null : anim.kind === 'move' ? anim.to : anim.region
  const sideOf = (pid: string) => st.players[pid]?.side ?? (pid === me ? 'fellowship' : 'sauron')
  const enemyOf = (pid: string) => opponentOf(st, pid)
  const fit = mapFit(x, y, w, h)

  // a layout effect: its overlays go in the same commit that draws the beat's end state
  useLayoutEffect(() => {
    const root = ref.current
    if (!root || !anim || still || !target) return
    const after = applyToBoard(board, anim, enemyOf)
    const plan = planOf(anim, board, after, me, them)
    const timers: number[] = []
    const made: HTMLElement[] = []
    const hidden: HTMLElement[] = []
    const at = (ms: number, f: () => void) => { timers.push(window.setTimeout(f, T(ms))) }
    const rb = root.getBoundingClientRect()
    const rel = (el: Element | null): Box => { if (!el) return { x: 0, y: 0, w: 0, h: 0 }; const r = el.getBoundingClientRect(); return { x: r.left - rb.left, y: r.top - rb.top, w: r.width, h: r.height } }
    const q = (s: string) => root.querySelector(s) as HTMLElement | null
    const ov = (html: string, x0: number, y0: number, z = 61) => {
      const d = document.createElement('div')
      d.style.cssText = `position:absolute;left:${x0}px;top:${y0}px;z-index:${z};pointer-events:none`
      d.innerHTML = html
      root.appendChild(d)
      made.push(d)
      return d
    }
    const hide = (el: HTMLElement | null) => { if (el) { el.style.visibility = 'hidden'; hidden.push(el) } }
    const by = anim.by, enemy = enemyOf(by)
    const fel = (pid: string) => sideOf(pid) === 'fellowship'
    const col = (pid: string) => mapCol(sideOf(pid))
    const who = (pid: string) => (pid === me ? 'me' : 'them')

    // ── the kit (beats7.js): pieces lifted into overlays, walked, dropped, knocked over ──
    const mkPiece = (pid: string, x0: number, y0: number): Pc => {
      const o = ov(`<span style="position:relative;width:${PIECE}px;height:${PIECE + 4}px;display:block">${pieceHtml(fel(pid))}</span>`, x0, y0, 72)
      return { el: o, fig: () => o.querySelector('[data-fig]'), sh: () => o.querySelector('[data-sh]'), bx: x0, by: y0, x: x0, y: y0 }
    }
    const piecesIn = (k: Region, pid: string) => [...root.querySelectorAll<HTMLElement>(`[data-pieces="${k}"][data-side="${who(pid)}"] [data-pc]`)]
    const take = (el: HTMLElement, pid: string): Pc => { const r = rel(el); hide(el); return mkPiece(pid, r.x, r.y) }
    const fresh = (pid: string, x0: number, y0: number): Pc => { const p = mkPiece(pid, x0, y0); p.el.style.opacity = '0'; return p }
    const tr = (p: Pc, x1: number, y1: number) => `translate(${(x1 - p.bx).toFixed(1)}px,${(y1 - p.by).toFixed(1)}px)`
    const show = (p: Pc, d: number) => at(d, () => { p.el.style.opacity = '1' })
    /** march: small steps with a 3 px bob, so it reads as walking */
    const walk = (p: Pc, x1: number, y1: number, d: number, per = 46, fixed?: number) => {
      const fx = p.x, fy = p.y, dist = Math.hypot(x1 - fx, y1 - fy), n = Math.max(2, Math.round(dist / 9)), dur = fixed ?? Math.max(180, n * per)
      p.x = x1; p.y = y1
      const kf: Keyframe[] = []
      for (let i = 0; i <= n; i++) { const u = i / n; kf.push({ transform: tr(p, fx + (x1 - fx) * u, fy + (y1 - fy) * u - (i % 2 ? 3 : 0)), offset: u }) }
      an(p.el, kf, dur, d, 'linear')
      return d + dur
    }
    const dust = (x0: number, y0: number, d: number) => {
      const o = ov('<div style="width:24px;height:8px;border-radius:50%;box-shadow:0 0 0 1.5px rgba(243,238,228,.55)"></div>', x0 - 12, y0 - 4, 71)
      an(o, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(.4)', opacity: 1, offset: 0.01 }, { transform: 'scale(1.7)', opacity: 0 }], 380, d, 'settle')
    }
    const drop = (p: Pc, d: number, hgt = 48) => {
      show(p, d)
      an(p.fig(), [{ transform: `translateY(${-hgt}px)` }, { transform: 'none' }], DROP, d, 'land')
      an(p.sh(), [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1 }], DROP, d, 'land')
      dust(p.x + 8, p.y + 18, d + 300)
      return d + DROP
    }
    /** lean in, then tip over away from the other; dir +1 = standing on the left */
    const topple = (p: Pc, dir: number, d: number) => {
      an(p.fig(), [{ transform: 'rotate(0)' }, { transform: `rotate(${dir * 16}deg)`, offset: 0.28 }, { transform: `translateY(3px) rotate(${-dir * 86}deg)`, offset: 0.75 }, { transform: `translateY(3px) rotate(${-dir * 86}deg)`, opacity: 0 }], 440, d, 'in')
      an(p.sh(), [{ opacity: 1 }, { opacity: 0 }], 260, d + 180, 'linear')
    }
    /** pairs meet between them and fall together; returns when the last pair is down */
    const fight = (att: Pc[], def: Pc[], d: number) => {
      let t = d
      for (let i = 0; i < Math.min(att.length, def.length, plan.pairs); i++) {
        const a = att[i], b = def[i], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2
        const e = Math.max(walk(a, mx - 9, my, t, 40, 180), walk(b, mx + 9, my, t, 40, 180))
        topple(a, 1, e); topple(b, -1, e); dust(mx + 8, my + 18, e + 200)
        t = e + 260
      }
      return t + 200
    }
    /** where n pieces stand in Region k: under its flag (measured from the label as it is) */
    const spots = (k: Region, n: number) => {
      const lab = q(`[data-lab="${k}"]`), row = lab?.querySelector('[data-flagrow]')
      const l = rel(lab), r = rel(row ?? lab)
      return pieceSpots(n, l.x + l.w / 2, r.y + r.h + 4)
    }
    const regroup = (list: Pc[], rs: { x: number; y: number }[], d: number) => { list.forEach((p, i) => rs[i] && walk(p, rs[i].x, rs[i].y, d + i * 40, 40)); return d + 300 }

    // ── the map's own coordinates, for overlays that sit exactly on a Region ──
    const map = q('svg[data-map]')
    const mr = rel(map), sc = mr.w / VB[2]
    let uid = 0
    const region = (k: Region, inner: (id: string) => string, z = 61) => {
      const id = `p7${anim.key}${++uid}`
      return ov(`<svg width="${mr.w}" height="${mr.h}" viewBox="${VB.join(' ')}" style="overflow:visible;display:block"><defs><clipPath id="${id}"><polygon points="${RG[k].p}"/></clipPath><clipPath id="${id}c"><path d="${COAST}"/></clipPath>` +
        `<pattern id="${id}h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${FILLS.sauron.bg}"/><line x1="0" y1="0" x2="0" y2="7" stroke="${FILLS.sauron.fg}" stroke-width="2.5"/></pattern>` +
        `<pattern id="${id}d" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="${FILLS.fellowship.bg}"/><circle cx="4" cy="4" r="1.4" fill="${FILLS.fellowship.fg}"/></pattern></defs>` +
        `<g clip-path="url(#${id}c)"><g clip-path="url(#${id})">${inner(id)}</g></g></svg>`, mr.x, mr.y, z)
    }
    /** the band inside the border flashes a colour once (620 sine) */
    const band = (k: Region, c: string, d: number) => {
      const o = region(k, () => `<polygon points="${RG[k].p}" fill="none" stroke="${c}" stroke-width="12"/>`)
      an(o, [{ opacity: 0 }, { opacity: 0.9, offset: 0.35 }, { opacity: 0 }], BAND, d, 'sine')
    }
    const toMap = (p: { x: number; y: number }) => [(p.x - mr.x) / sc + VB[0], (p.y - mr.y) / sc + VB[1]]
    /** the new holder's colour washes over the Region from a point (soft circle, 620 settle); the old band fades */
    const wash = (k: Region, pid: string, from: { x: number; y: number }, d: number) => {
      const [mx, my] = toMap(from)
      const o = region(k, id => `<g data-w><polygon points="${RG[k].p}" fill="url(#${id}${fel(pid) ? 'd' : 'h'})"/><polygon points="${RG[k].p}" fill="none" stroke="${col(pid)}" stroke-opacity=".85" stroke-width="7"/></g>`, 60)
      const px = ((mx - VB[0]) / VB[2]) * 100, py = ((my - VB[1]) / VB[3]) * 100
      an(o.querySelector('[data-w]'), [{ clipPath: `circle(0% at ${px}% ${py}%)` }, { clipPath: `circle(150% at ${px}% ${py}%)` }], WASH, d, 'settle')
      an(q(`[data-edge="${k}"]`), [{ opacity: 1 }, { opacity: 0 }], 400, d + 100, 'linear')
    }
    /** a flag changes: lowered into its pole and the new one raised (overshooting 3 px), or faded to neutral */
    const flag = (k: Region, pid: string, d: number, how: 'fade' | 'raise') => {
      const f = q(`[data-flag="${k}"]`)
      if (!f) return
      const r = rel(f)
      const n = f.cloneNode(true) as HTMLElement
      for (const [k2, v] of Object.entries(flagStyle(pid ? col(pid) : null))) n.style.setProperty(k2.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`), typeof v === 'number' ? `${v}px` : String(v))
      if (pid) n.style.boxShadow = 'none'
      const holder = ov('', r.x, r.y, 68)
      holder.appendChild(n)
      if (how === 'fade') { an(n, [{ opacity: 0 }, { opacity: 1 }], 360, d, 'linear'); an(f, [{ opacity: 1 }, { opacity: 0 }], 360, d, 'linear'); return }
      an(f, [{ transform: 'none', clipPath: 'inset(-4px)' }, { transform: 'translateY(12px)', clipPath: 'inset(-4px -4px 100% -4px)' }], 260, d, 'in')
      an(n, [{ transform: 'translateY(14px)', clipPath: 'inset(-4px -4px 100% -4px)', opacity: 0 }, { transform: 'translateY(14px)', clipPath: 'inset(-4px -4px 100% -4px)', opacity: 1, offset: 0.4 },
        { transform: 'translateY(-3px)', clipPath: 'inset(-4px)', opacity: 1, offset: 0.85 }, { transform: 'none', clipPath: 'inset(-4px)', opacity: 1 }], FLAG, d + 120, 'settle')
    }
    /** a keep rises out of the map beside the flag (300 settle); the flag makes room for it */
    const keepUp = (k: Region, pid: string, d: number) => {
      const row = q(`[data-lab="${k}"] [data-flagrow]`)
      const r = rel(row)
      const kp = ov(`<span style="width:24px;height:24px;border-radius:50%;background:#15151A;box-shadow:inset 0 0 0 2px ${col(pid)};display:flex;align-items:center;justify-content:center;color:${col(pid)}"><span class="mk" style="width:14px;height:14px">${MARKS['parts/fortress']}</span></span>`, r.x - 9.5, r.y, 69)
      kp.style.opacity = '0'
      an(kp, [{ transform: 'translateY(10px) scale(.8)', opacity: 0 }, { transform: 'none', opacity: 1 }], 300, d, 'settle')
      an(row, [{ transform: 'none' }, { transform: 'translateX(9.5px)' }], 300, d, 'settle')
      return { x: r.x - 9.5, y: r.y }
    }

    const end = plan.end
    let hold: { x: number; y: number } | null = null
    if (anim.kind === 'units' || anim.kind === 'landmark') {
      const k = anim.region
      const amount = anim.kind === 'units' ? anim.amount : anim.units
      const old = piecesIn(k, by).map(e => take(e, by))
      if (anim.kind === 'landmark') {
        // M5: the tile slams down onto the Region (260 in); the map jolts (260 land); it holds; it tips back as the keep
        // rises (300 at 820); the pieces hop out of the keep onto their spots, 120 apart
        const fr = rel(q(`[data-flag="${k}"]`))
        const tw = 150, th = 96, tx = fr.x + fr.w / 2 - tw / 2, ty = fr.y - th + 6
        // the tile is drawn by React off screen (below) and placed here
        const tile = q('[data-fx="tile"]') ?? document.createElement('div')
        tile.style.left = `${tx}px`; tile.style.top = `${ty}px`; tile.style.width = `${tw}px`; tile.style.height = `${th}px`
        an(tile,[{ transform: `translateY(${-ty - th}px)` }, { transform: 'none' }], 260, 0, 'in')
        an(map, [{ transform: 'none' }, { transform: 'translateY(3px)' }, { transform: 'none' }], 260, 260, 'land')
        dust(tx + tw / 2, ty + th, 260)
        an(tile, [{ transform: 'perspective(400px) rotateX(0)', opacity: 1 }, { transform: 'perspective(400px) rotateX(90deg)', opacity: 0 }], 300, 820, 'in')
        const kp = keepUp(k, by, 900)
        const rs = spots(k, old.length + amount)
        regroup(old, rs, LM_HOP)
        if (!plan.fightAt) {
          for (let i = 0; i < Math.min(amount, rs.length - old.length); i++) {
            const r = rs[old.length + i], p = fresh(by, kp.x + 4, kp.y), d = LM_HOP + i * 120
            show(p, d)
            const kf: Keyframe[] = []
            for (let j = 0; j <= 10; j++) { const u = j / 10; kf.push({ transform: `translate(${((r.x - p.bx) * u).toFixed(1)}px,${((r.y - p.by) * u - 28 * Math.sin(Math.PI * u)).toFixed(1)}px)`, offset: u }) }
            an(p.el, kf, 320, d, 'settle')
            dust(r.x + 8, r.y + 18, d + 300)
          }
        }
      }
      if (plan.fightAt) {
        // M7: your pieces drop in at the Region's edge, left of hers, 120 apart; each pair marches to meet halfway,
        // leans in and tips over; the survivors march back into a tidy group
        const def = piecesIn(k, enemy).map(e => take(e, enemy))
        const minx = def.length ? Math.min(...def.map(p => p.x)) : rel(q(`[data-lab="${k}"]`)).x, y0 = def[0]?.y ?? rel(q(`[data-flag="${k}"]`)).y + 28
        const att = Array.from({ length: Math.min(amount, 6) }, (_, i) => fresh(by, minx - 26 - i * 18, y0))
        const d0 = anim.kind === 'landmark' ? plan.fightAt - 400 : 80
        att.forEach((p, i) => drop(p, d0 + i * ATT_GAP, 40))
        const fe = fight(att, def, plan.fightAt)
        const restA = att.slice(plan.pairs), restD = def.slice(plan.pairs)
        if (restA.length) { const rs = spots(k, old.length + restA.length); regroup([...old, ...restA], rs, fe); hold = rs[old.length] ?? rs[0] }
        else if (restD.length) regroup(restD, spots(k, restD.length), fe)
      } else if (anim.kind === 'units') {
        // M6: the pieces already there shuffle along; each new one drops 48 px onto its spot and bounces, 130 apart
        const rs = spots(k, old.length + amount)
        regroup(old, rs, 60)
        for (let i = 0; i < Math.min(amount, rs.length - old.length); i++) { const r = rs[old.length + i]; drop(fresh(by, r.x, r.y), 200 + i * DROP_GAP) }
        hold = rs[old.length] ?? null
      }
    } else if (anim.kind === 'move') {
      // M50 = M8: the trail draws in; one piece is picked up (rises 12 px, grows 1.3; its shadow stays on the map) and
      // carried along the trail, the dots lighting as it passes; the pieces left behind close up; it is set down
      const a = RG[anim.from].c, b = RG[anim.to].c, s0 = fit.s
      const sy = a[1] + 27 / s0, ey = b[1] + 27 / s0, qx = (a[0] + b[0]) / 2, qy = Math.min(sy, ey) - 46
      const trail = ov(`<svg width="${mr.w}" height="${mr.h}" viewBox="${VB.join(' ')}" style="overflow:visible;display:block"><path d="M${a[0]} ${sy} Q${qx} ${qy} ${b[0]} ${ey}" stroke="${AMB}" stroke-width="5" stroke-linecap="round" stroke-dasharray="0 10" fill="none"/>` +
        `<circle cx="${a[0]}" cy="${sy}" r="5" fill="${AMB}"/><circle data-target cx="${b[0]}" cy="${ey}" r="12" fill="none" stroke="${AMB}" stroke-width="2.5"/><circle cx="${b[0]}" cy="${ey}" r="4" fill="${AMB}"/></svg>`, mr.x, mr.y, 62)
      const path = trail.querySelector('path') as SVGPathElement
      const L = path.getTotalLength()
      const pt = (u: number) => { const p = path.getPointAtLength(L * u); return { x: mr.x + (p.x - VB[0]) * sc, y: mr.y + (p.y - VB[1]) * sc } }
      const p0 = pt(0)
      an(trail, [{ clipPath: `inset(-30px ${(mr.w - (p0.x - mr.x) + 6).toFixed(1)}px -30px -30px)` }, { clipPath: 'inset(-30px)' }], 360, 0, 'slide')
      const src = piecesIn(anim.from, by).map(e => take(e, by))
      const mover = src[src.length - 1] ?? fresh(by, p0.x - 8, p0.y - 18)
      if (!src.length) show(mover, 0)
      const stay = src.slice(0, -1)
      const her = plan.fightAt ? piecesIn(anim.to, enemy).map(e => take(e, enemy)) : []
      const mineThere = !plan.fightAt ? piecesIn(anim.to, by).map(e => take(e, by)) : []
      const dest = her[0] ? { x: her[0].x - 20, y: her[0].y } : (() => { const rs = spots(anim.to, mineThere.length + 1); regroup(mineThere, rs, MOVE_SET); return rs[mineThere.length] ?? rs[0] })()
      hold = dest
      an(mover.fig(), [{ transform: 'none' }, { transform: 'translateY(-12px) scale(1.3)' }], 240, 200, 'settle')
      an(mover.sh(), [{ transform: 'none' }, { transform: 'scale(1.6)', opacity: 0.6 }], 240, 200, 'settle')
      const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
      const o0 = { x: mover.x - p0.x, y: mover.y - p0.y }, p1 = pt(1), o1 = { x: dest.x - p1.x, y: dest.y - p1.y }
      const kf: Keyframe[] = []
      for (let i = 0; i <= 30; i++) { const u = i / 30, e = ease(u), p = pt(e); kf.push({ transform: tr(mover, p.x + o0.x + (o1.x - o0.x) * e, p.y + o0.y + (o1.y - o0.y) * e), offset: u }) }
      an(mover.el, kf, MOVE_D, 440, 'linear')
      mover.x = dest.x; mover.y = dest.y
      const inv = (v: number) => { let lo = 0, hi = 1; for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ease(m) < v) lo = m; else hi = m } return lo }
      const n = Math.floor((L * sc) / (10 * sc))
      for (let i = 1; i <= n; i++) {
        const p = pt(i / n), dt = ov(`<i style="display:block;width:6px;height:6px;border-radius:50%;background:#FFE3A8;box-shadow:0 0 6px ${AMB}"></i>`, p.x - 3, p.y - 3, 63)
        dt.style.opacity = '0'
        an(dt, [{ opacity: 1, transform: 'scale(1.4)' }, { opacity: 0, transform: 'scale(.6)' }], 420, 440 + MOVE_D * inv(i / n), 'settle')
      }
      regroup(stay, spots(anim.from, stay.length), 520)
      an(mover.fig(), [{ transform: 'translateY(-12px) scale(1.3)' }, { transform: 'none' }], 220, MOVE_SET, 'land')
      an(mover.sh(), [{ transform: 'scale(1.6)', opacity: 0.6 }, { transform: 'none', opacity: 1 }], 220, MOVE_SET, 'land')
      dust(dest.x + 8, dest.y + 18, MOVE_SET + 180)
      an(trail.querySelector('[data-target]'), [{ opacity: 1 }, { opacity: 0 }], 200, MOVE_SET, 'linear')
      const fe = plan.fightAt ? fight([mover], her, plan.fightAt) : MOVE_SET + 220
      an(trail, [{ opacity: 1 }, { opacity: 0 }], 260, fe, 'linear')
      if (plan.fightAt && her.length > 1) regroup(her.slice(1), spots(anim.to, her.length - 1), fe)
    } else if (anim.kind === 'fortress') {
      keepUp(anim.region, by, 0)
    } else if (anim.kind === 'remove') {
      // a piece or a keep is taken off: it shrinks with a flash (240 in at 120); the rest close up
      const k = anim.region
      const flash = (x0: number, y0: number) => {
        const f = ov(`<span style="display:block;width:34px;height:34px;border-radius:50%;background:radial-gradient(#FFF0B8,${EMB} 45%,rgba(229,102,74,0) 70%)"></span>`, x0 - 17, y0 - 17, 73)
        an(f, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1.5)', opacity: 1 }, { transform: 'scale(2)', opacity: 0 }], 360, 0, 'linear')
      }
      if (anim.what === 'unit') {
        const ps = piecesIn(k, enemy).map(e => take(e, enemy))
        const gone = ps[ps.length - 1]
        if (gone) { an(gone.el, [{ transform: 'none', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], 240, 120, 'in'); flash(gone.x + 8, gone.y + 10) }
        regroup(ps.slice(0, -1), spots(k, ps.length - 1), 200)
      } else {
        const keeps = [...root.querySelectorAll<HTMLElement>(`[data-lab="${k}"] [data-keep]`)]
        const kp = keeps.find(e => (e.style.boxShadow || '').includes(col(enemy))) ?? keeps[keeps.length - 1]
        if (kp) { const r = rel(kp); an(kp, [{ transform: 'none', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], 240, 120, 'in'); flash(r.x + r.w / 2, r.y + r.h / 2) }
      }
    }

    // the Region's colour: the band flashes its holder's colour; a new holder washes in and its flag is raised; a Region
    // left empty fades its flag to neutral and flashes white
    const newH = holderOf(after, target, me, them)
    if (plan.band != null && !plan.hands) band(target, newH ? col(newH) : INK, plan.band)
    if (plan.hands && newH) {
      const lab = rel(q(`[data-lab="${target}"]`))
      wash(target, newH, hold ? { x: hold.x + 8, y: hold.y + 10 } : { x: lab.x + lab.w / 2, y: lab.y + 30 }, end + 100)
      flag(target, newH, end + 200, 'raise')
    }
    if (plan.empties) {
      flag(plan.empties, '', end, 'fade')
      an(q(`[data-edge="${plan.empties}"]`), [{ opacity: 1 }, { opacity: 0 }], 360, end, 'linear')
      band(plan.empties, INK, end)
    }
    const cleanup = () => {
      timers.forEach(clearTimeout)
      made.forEach(d => d.remove())
      hidden.forEach(e => { e.style.visibility = '' })
      ;[...root.querySelectorAll<HTMLElement>('[data-flag],[data-flagrow],[data-edge],[data-keep],svg[data-map]')].forEach(e => e.getAnimations().forEach(a => a.cancel()))
    }
    // the overlays go as the board takes the beat's end state (`still`, the same commit)
    return cleanup
  }, [anim?.key, still]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={ref} className="abs" style={{ left: 0, top: 0 }}>
      <MapV2 x={x} y={y} w={w} h={h} board={toView(st, me, board)} mySide={mySide} hl={focus} sel={target ? [target] : []} />
      {anim?.kind === 'landmark' && !still && (
        <div data-fx="tile" className="tile" style={{ left: -999, top: -999, width: 150, height: 96, zIndex: 66, transformOrigin: '50% 100%' }}>
          <div className="tw" style={{ bottom: 24 }}><LandmarkScene id={anim.id} /></div>
          <div className="tn"><Mark name="parts/landmark" size={14} />{LANDMARKS[anim.id].name}</div>
        </div>
      )}
    </div>
  )
}

/** The beat sheet: C1's geometry with no buttons, "Tap to skip", the map playing its beat, the note. */
export function BeatSheetV2({ F, sheet, onSkip, children }: { F: Frame; sheet: SheetState; onSkip: () => void; children: (g: { x: number; y: number; w: number; h: number }) => ReactNode }) {
  const top = F.st + (F.c ? 6 : 20)
  const ft = F.H - F.sb - 12 - 52
  const noteY = ft - (F.c ? 58 : 72)
  const mt = top + (F.c ? 78 : 92)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (sheet.closing) an(el, [{ transform: 'none' }, { transform: `translateY(${F.H - top}px)` }], 240, 0, 'slide')
    else if (sheet.mode === 'rise') an(el, [{ transform: `translateY(${F.H - top}px)` }, { transform: 'none' }], 280, 0, 'slide')
  }, [sheet.closing, sheet.key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H, zIndex: 20 }} onClick={onSkip} role="status" aria-label={`${sheet.title}. Tap to skip.`}>
      <div className="abs" style={{ inset: 0, background: 'rgba(8,9,15,.62)' }} />
      <div ref={ref} className="abs" style={{ left: 0, top: 0, width: F.W, height: F.H }}>
        <Panel F={F} top={top} style={{ animation: 'none', ...(sheet.theirs ? { boxShadow: `0 -2px 0 ${EMB}` } : {}) }}>
          <div style={{ position: 'absolute', left: 16, right: 16, top: 22 }}>
            <Head F={F} lead={sheet.lead} title={sheet.title} sub={sheet.sub} />
            <span style={{ position: 'absolute', right: 0, top: 4, font: "500 12px 'Work Sans'", color: '#BCB6AB' }}>Tap to skip</span>
          </div>
        </Panel>
        <div className="abs" style={{ left: 0, top: 0, zIndex: 11 }}>
          {children({ x: 16, y: mt, w: F.W - 32, h: noteY - mt - 10 })}
          <div className="abs" style={{ left: 16, top: noteY, width: F.W - 32 }}><Note icon={null}>{sheet.note}</Note></div>
        </div>
        {sheet.pressed && (
          <div className="abs" style={{ left: 16, top: ft, width: F.W - 32, display: 'flex', zIndex: 12, animation: 'lotr-fade-out 120ms linear forwards' }}>
            <span className="bt p">{sheet.pressed}</span>
          </div>
        )}
      </div>
    </div>
  )
}
