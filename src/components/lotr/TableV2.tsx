// Duel for Middle-earth, round 2: the table (frames T1, T1r1–T1r6, O1, D1–D3; final_A/lotr/v2/ui.js U.lay, U.table,
// U.road, U.pbar, U.structure, U.tabs). Everything is placed in the phone's px from design's formulas: the sky with
// the braziers and the road, the opponent's bar on top, the chapter's layout, the front cards in rows, your bar, tabs.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Card, LotrState, Race, Region, Skill, TokenPower } from '../../types/lotr'
import { CARDS, RACES, REGIONS, TOKENS } from '../../data/lotrCards'
import { EASE, T, an, transient } from './motion'
import type { Box } from './motion'
import { Roll, RollCoin } from './Roll'
import { AGE_SPAN } from '../duel/shapes'
import { isPresent, raceSymbols, skillsOf } from '../../utils/lotrLogic'
import { Coin, Mark, RACE_MARK, REGION_MARK, SKILL_MARK } from './Parts'
import type { MarkName } from './marks'
import { BANDS, World } from './art'
import { AMB, BG, BLU, CardFace, EMB, Glyph, INK, MUT, Tok, chainMark } from './Card'
import { Dots, Icon } from './icons'
import { cardTitle } from './view'
import type { Frame } from './frame'

// ── geometry (U.lay and U.table, rows mode: the default since round 6) ─────────────────────────────────────────
export interface TableGeom {
  /** your bar's top and height */
  bar: number; barH: number
  /** the opponent's bar */
  ob: number; obH: number
  /** the braziers' rows */
  b1: number; b2: number
  /** the structure's minis */
  mw: number; mh: number; strT: number; strB: number
  /** the sky's height, the road's baseline, the danger strip's top */
  sky: number; road: number; capY: number
  /** the front cards: per row counts, card size, first row's top */
  rows: number[]; cw: number; ch: number; cards: number; rg: number
}

export function tableGeom(F: Frame, n: number, danger: boolean): TableGeom {
  const { W, H, c, big } = F
  const bar = c ? H - 12 - 48 : H - F.sb - 46 - 8 - 52
  const barH = c ? 48 : 52
  const cardB = bar - 20
  const mh = c ? 34 : big ? 48 : 44
  const mw = Math.round(mh * 0.72)
  const b1 = F.st + (c ? 50 : big ? 60 : 54)
  const b2 = b1 + (c ? 48 : big ? 60 : 56)
  // rows 28 apart (v3, from 16), so a "Reveals n" tab clears the price badge of the card above
  const gap = 6, rg = 28
  const capH = 40
  const strH = c ? 76 : big ? 104 : 90
  const need = b2 + (c ? 70 : 84) + (c ? 42 : 48) + strH + 26
  /** a card for two rows in `room` px of height, `per` to the row */
  const twoRows = (room: number, per: number) => {
    const ch = Math.floor(Math.min(c ? 130 : 170, (room - rg) / 2))
    const cw = Math.min(Math.floor((W - 16 - (per - 1) * gap * 2) / per), big ? 124 : 116, Math.round(ch / 1.2))
    return { cw, ch: Math.round(Math.min(ch, cw * 1.42)) }
  }
  // the frame never moves (the user's call): the sky, the road and the structure always stand as for two rows of three
  const frame = twoRows(cardB - need, 3)
  const frameTop = cardB - 2 * frame.ch - rg
  const capY = frameTop - (c ? 8 : 4)
  const strB = capY - 6
  const strT = strB - strH
  const sky = strT - 12
  const road = sky - (c ? 40 : 46)
  // the cards share what's left: a danger strip takes its band from them, not from the frame
  const top = frameTop + (danger ? capH : 0)
  const area = cardB - top
  const k = Math.max(1, n)
  const oneW = Math.floor((W - 16 - (k - 1) * gap * 2) / k)
  const rows = k === 1 ? [1] : oneW >= 100 ? [k] : [Math.ceil(k / 2), Math.floor(k / 2)]
  const base = { bar, barH, ob: F.st + (c ? 0 : 2), obH: c ? 44 : 48, b1, b2, mw, mh, strT, strB, sky, road, capY, rows, rg }
  if (rows.length === 2) {
    const { cw, ch } = twoRows(area, rows[0])
    return { ...base, cw, ch, cards: cardB - 2 * ch - rg }
  }
  // one row: larger, floating in the middle of the two rows' space (as 7 Wonders Duel's row does)
  const room = area - 13 // the price badge hangs under the card
  const maxCw = k === 1 ? (c ? 150 : 190) : k === 2 ? (c ? 130 : big ? 170 : 150) : W
  const cw = Math.min(oneW, maxCw, Math.round(room / 1.2))
  const ch = Math.round(Math.min(room, cw * 1.42))
  return { ...base, cw, ch, cards: Math.round(top + (area - ch) / 2) }
}

/**
 * Which front cards the rows are laid out for, in order. Once a take has played, the row is already the move's result:
 * the cards it will turn over keep their places open, so nothing closes up only to open again (the user's call). While
 * a card still to go stands in the row, or the chapter is changing, the row is what shows.
 */
export function frontPlan(shown: number[], live: number[], sameChapter: boolean): number[] {
  return sameChapter && shown.every(i => live.includes(i)) ? live : shown
}

/**
 * Where front card k (0-based, left to right, top row first) sits: rows centred, 12 apart. `n`: fewer cards than the
 * geometry was laid out for (one lifted into its read): they keep their size and close up within the same rows.
 */
export function frontPos(F: Frame, g: TableGeom, k: number, n?: number): { x: number; y: number } {
  const rows = n == null || n === g.rows.reduce((a, b) => a + b, 0) ? g.rows : g.rows.length === 1 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)]
  let r = 0, i = k
  while (r < rows.length - 1 && i >= rows[r]) { i -= rows[r]; r++ }
  const inRow = rows[r], g2 = 12
  const rw = inRow * g.cw + (inRow - 1) * g2
  return { x: Math.round((F.W - rw) / 2 + i * (g.cw + g2)), y: g.cards + r * (g.ch + g.rg) }
}

/**
 * The table's layout follows the number of front cards (design's U.table): when the rows change, the sky, the road
 * and the structure glide to their new places with the cards (M45's 360 settle at 200) instead of jumping there.
 */
export function useGlide(value: number, how: 'y' | 'h' = 'y') {
  const ref = useRef<HTMLDivElement>(null)
  const prev = useRef(value)
  useLayoutEffect(() => {
    const p = prev.current
    prev.current = value
    if (p === value || !ref.current || !value) return
    const from = how === 'y' ? `translateY(${p - value}px)` : `scaleY(${p / value})`
    an(ref.current, [{ transform: from, transformOrigin: '50% 0' }, { transform: 'none', transformOrigin: '50% 0' }], 360, 200, 'settle')
  }, [value]) // eslint-disable-line react-hooks/exhaustive-deps
  return ref
}

// ── the sky (U.sky) ──────────────────────────────────────────────────────────────────────────────────────────
export function Sky({ F, h, chapter }: { F: Frame; h: number; chapter: 1 | 2 | 3 }) {
  const W = F.W
  const ref = useGlide(h, 'h')
  return <div ref={ref} className="abs" style={{ left: 0, top: 0, width: W, height: h }}><World w={W} h={h} ambient o={{
    bands: BANDS[chapter], hz: h - 4, pal: chapter === 3 ? 'deep' : 'night', seed: chapter * 7, stars: 70, moon: null,
    doom: [W - 46, h - 6, Math.min(110, h * 0.3), {}], tower: [W - 14, h - 24, h * 0.2], clouds: 3,
  }} /></div>
}

// ── braziers (U.bowls) ───────────────────────────────────────────────────────────────────────────────────────
/** a brazier's flame: amber, ember, or the Fellowship's blue fire */
export type Lit = 'y' | 'o' | 'b' | ''
const flickerMs = (id: string) => 900 + ([...id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 500)

export function Bowl({ x, y, mark, lit, extra, scale, shared, id, noMark }: { x: number; y: number; mark: MarkName; lit: Lit; extra?: string; scale?: number
  /** the other side holds it too: the small dot, in that side's colour */
  shared?: string; id?: string; noMark?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const was = useRef(lit)
  const [out, setOut] = useState<Lit>('')
  // M11: lights (the flame grows 0 → 1.15 → 1, 360 land; the glow blooms, 500 settle) or goes out (the flame shrinks
  // to 0 and a smoke wisp rises 14 px, 420 in)
  useLayoutEffect(() => {
    const prev = was.current
    was.current = lit
    if (prev === lit) return
    const el = ref.current
    if (!el) return
    if (lit) {
      an(el.querySelector('b'), [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.65 }, { transform: 'scale(1)' }], 360, 0, 'land')
      an(el.querySelector('.glow'), [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.3)', opacity: 1, offset: 0.4 }, { transform: 'scale(1)', opacity: 0 }], 500, 0, 'settle')
    } else if (prev) {
      setOut(prev)
    }
  }, [lit])
  useLayoutEffect(() => {
    if (!out || !ref.current) return
    an(ref.current.querySelector('b.out'), [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0)', opacity: 0 }], 420, 0, 'in')
    an(ref.current.querySelector('.smoke'), [{ transform: 'translateY(0)', opacity: 0.6 }, { transform: 'translateY(-14px)', opacity: 0 }], 420, 0, 'in')
    const t = window.setTimeout(() => setOut(''), 460)
    return () => clearTimeout(t)
  }, [out])
  // M34: the needed brazier's ring pulses twice (600 sine at 360)
  useLayoutEffect(() => {
    if (!extra || !ref.current) return
    an(ref.current.querySelector('i'), [{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], 600, 360, 'sine')
  }, [extra])
  return (
    <div ref={ref} className={`bowl${lit ? ` ${lit}` : ''}${extra ? ` ${extra}` : ''}`} data-brazier={id}
      style={{ left: x, top: y, ...(scale ? { transform: `scale(${scale})` } : {}), ['--fp' as string]: `${flickerMs(id ?? mark)}ms` }}>
      {lit && <span className="glow" aria-hidden />}
      {lit && <b />}
      {!lit && out && <b className={`out ${out}`} />}
      {!lit && out && <span className="smoke" aria-hidden />}
      <i />
      {!noMark && <em><Mark name={mark} size={15} color={lit === 'y' ? AMB : lit === 'o' ? EMB : lit === 'b' ? BLU : '#8A8490'} /></em>}
      {shared && <span aria-hidden style={{ position: 'absolute', right: -2, top: 6, width: 7, height: 7, borderRadius: 4, background: shared, boxShadow: '0 0 0 1.5px #08090F' }} />}
    </div>
  )
}

// the road (U.road, v3): components/lotr/RoadV3.tsx
export { Road, ROAD_N, roadPoints } from './RoadV3'

// ── a player's bar (U.pbar, U.chipGroup) ─────────────────────────────────────────────────────────────────────
export interface BarInfo { skills: [Skill, number][]; choices: Skill[][]; chains: string[]; coins: number; tokens: TokenPower[] }

export function barInfo(st: LotrState, pid: string, coins?: number): BarInfo {
  const p = st.players[pid]
  if (!p) return { skills: [], choices: [], chains: [], coins: 0, tokens: [] }
  const s = skillsOf(p)
  const order: Skill[] = ['ruse', 'strength', 'courage', 'knowledge', 'leadership']
  const chains = p.cards.map(id => CARDS[id]?.chainTo).filter((x): x is string => !!x)
  return { skills: order.filter(k => s.fixed[k] > 0).map(k => [k, s.fixed[k]]), choices: s.choices, chains, coins: coins ?? p.coins, tokens: p.tokens }
}

/**
 * The chips: skills (with counts and choice cards), chains, Alliance tokens. At 390 and 375 more than 2 chains collapse
 * to "+n" (design's round 6); where even that doesn't fit, the bar collapses further until it does (`level`): all the
 * chains to "+n", then the choice cards, then all but the first Alliance token, then all of them to "+n", and at
 * last the chains go (as they do at 375; Everything played still lists them).
 */
function Chips({ info, sz, tight, noChains, level = 0 }: { info: BarInfo; sz: number; tight: boolean; noChains?: boolean; level?: number }) {
  let chains: string[] = info.chains
  if ((tight || level >= 1) && chains.length > 2) chains = [...chains.slice(0, 2), `+${chains.length - 2}`]
  if (level >= 2 && chains.length) chains = [`+${info.chains.length}`]
  const choices = level >= 3 ? [] : info.choices
  const hiddenChoices = level >= 3 && info.choices.length ? `+${info.choices.length}` : ''
  return (
    <>
      {(info.skills.length > 0 || info.choices.length > 0) && (
        <span data-skills className="chip" style={{ gap: 5, padding: '0 10px', flex: 'none' }}>
          {info.skills.map(([k, n]) => (
            <span key={k} data-skill={k} style={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
              <Mark name={SKILL_MARK[k]} size={sz} />{n > 1 && <b style={{ font: "800 12px 'Work Sans'" }}>{n}</b>}
            </span>
          ))}
          {hiddenChoices && <b style={{ font: "800 12px 'Work Sans'", color: MUT }}>{hiddenChoices}</b>}
          {choices.map((ch, i) => (
            <span key={`c${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              {ch.map((k, j) => <span key={k} style={{ display: 'contents' }}>{j > 0 && <i style={{ width: 1, height: sz * 0.7, background: 'currentColor', opacity: 0.5 }} />}<Mark name={SKILL_MARK[k]} size={sz * 0.8} /></span>)}
            </span>
          ))}
        </span>
      )}
      {!noChains && level < 6 && chains.length > 0 && (
        <span className="chip" style={{ gap: 4, padding: '0 9px', flex: 'none', color: MUT }}>
          {chains.map((k, i) => k[0] === '+' ? <b key={i} style={{ font: "800 12px 'Work Sans'" }}>{k}</b> : <Mark key={i} name={chainMark(k)} size={sz - 1} />)}
        </span>
      )}
      {/* M13: an Alliance token kept lands at the end of the chips, 26 px */}
      {info.tokens.length > 0 && (
        <span data-tokens style={{ display: 'flex', gap: 3, flex: 'none', alignItems: 'center' }}>
          {(level >= 5 ? [] : level >= 4 ? info.tokens.slice(0, 1) : info.tokens).map(t => (
            <span key={t} className="seal" style={{ width: 26, height: 26, borderWidth: 1.5, boxShadow: '0 2px 0 #08090F' }}>
              <Mark name={RACE_MARK[t === 'hobbitsEagle' ? 'eagle' : TOKENS[t].race]} size={13} />
            </span>
          ))}
          {level >= 4 && info.tokens.length > (level >= 5 ? 0 : 1) && <b style={{ font: "800 12px 'Work Sans'", color: MUT }}>+{info.tokens.length - (level >= 5 ? 0 : 1)}</b>}
        </span>
      )}
    </>
  )
}

export function PlayerBar({ F, y, h, ts, side, name, on, bottom, info, coinKey, right, away, waiting }: {
  F: Frame; y: number; h: number; ts: number; side: 'fellowship' | 'sauron'; name?: string; on: boolean; bottom?: boolean
  info: BarInfo; coinKey: string; right?: ReactNode; away?: boolean
  /** M37: your bar dims to 70 % while the other player thinks */
  waiting?: boolean
}) {
  const ring = bottom ? AMB : EMB
  // collapse the chips until they fit (no text is ever clipped: design's round 6)
  const chipsEl = useRef<HTMLSpanElement>(null)
  const [level, setLevel] = useState(0)
  const sig = `${info.skills.length}.${info.choices.length}.${info.chains.length}.${info.tokens.length}.${F.W}.${on}`
  useLayoutEffect(() => { setLevel(0) }, [sig])
  useLayoutEffect(() => {
    const el = chipsEl.current
    if (el && el.scrollWidth > el.clientWidth + 1 && level < 6) setLevel(l => l + 1)
  }, [level, sig])
  return (
    <>
      <div className="abs" {...(bottom ? { 'data-tray': true } : { 'data-opp': true })} style={{
        left: 0, top: y, width: F.W, height: h, zIndex: 3,
        ...(bottom
          ? { background: BG, borderTop: `1.5px solid ${on ? AMB : 'rgba(243,238,228,.14)'}` }
          : { background: 'rgba(8,9,15,.35)', borderTop: `1.5px solid ${on ? EMB : 'rgba(243,238,228,.1)'}`, borderBottom: `1.5px solid ${on ? EMB : 'rgba(243,238,228,.1)'}` }),
      }}>
        {/* M37: their bar's ember wash breathes while they think */}
        {on && !bottom && <div className="wash" style={{ position: 'absolute', inset: 0, background: 'rgba(229,102,74,.12)' }} />}
      </div>
      <div data-bar={bottom ? 'me' : 'them'} className={`abs${waiting ? ' waiting' : ''}`} style={{ left: 12, top: y + (h - (ts + 4)) / 2, width: F.W - 24, height: ts + 4, display: 'flex', alignItems: 'center', gap: 8, zIndex: 4 }}>
        <span data-bartok style={{ display: 'flex' }}><Tok side={side} s={ts} ring={on ? ring : null} /></span>
        {/* a long name gives way before the chips do (the user's call): it takes nearly all the shrinking, down to its minimum */}
        {name && (
          <span style={{ display: 'flex', flex: '0 1000 auto', minWidth: 48, font: `700 ${F.c ? 15 : 17}px/1.2 'Work Sans'`, whiteSpace: 'nowrap' }}>
            <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{name}</span>
            {away && <span style={{ flex: 'none', fontWeight: 500, color: MUT }}> · away</span>}
          </span>
        )}
        {on && !bottom && <span className="think on" style={{ margin: '0 2px' }} aria-label="thinking"><i /><i /><i /></span>}
        <span ref={chipsEl} data-chips style={{ flex: '0 1 auto', minWidth: 0, display: 'flex', gap: 5, overflow: 'hidden' }}>
          <Chips info={info} sz={F.c ? 14 : 16} tight={F.W < 430} noChains={F.c && !!name} level={level} />
        </span>
        <span data-coin={coinKey} style={{ display: 'flex', flex: 'none', marginLeft: 'auto' }}><RollCoin n={info.coins} size={30} /></span>
        {right}
      </div>
    </>
  )
}

// ── the structure (U.structure) ──────────────────────────────────────────────────────────────────────────────
/**
 * v3 item 4: every row keeps a strip at least 13 px tall (11 at 375) for its marks; the minis grow shorter to make room,
 * and the stack can grow up into the sky's foot.
 */
export function miniPlan(F: Frame, g: TableGeom, chapter: 1 | 2 | 3) {
  const nRows = AGE_SPAN[chapter].rows
  const minB = F.c ? 11 : 13, avail = g.strB - g.strT
  const mh = Math.round(Math.max(g.mh * 0.7, Math.min(g.mh, avail - minB * (nRows - 1))))
  const step = Math.max(minB, (avail - mh) / (nRows - 1))
  return { mh, step, top: g.strB - mh - step * (nRows - 1), band: Math.floor(Math.min(step, mh)) }
}

/** A mini over part of another: its span across that mini (it can run past the sides), how far down that mini it starts, its corners' radius. */
export interface Cover { x0: number; x1: number; y: number; r?: number }

/** How far a mini's ring stands outside its box, from its computed box-shadow: the widest spread, 0 with none. */
export function ringOf(boxShadow: string): number {
  return Math.max(0, ...[...boxShadow.matchAll(/-?[\d.]+px -?[\d.]+px -?[\d.]+px (-?[\d.]+)px/g)].map(m => +m[1]))
}

/**
 * The window a card w × h slides down through to go behind the minis over it, in its resting place's px: open from
 * `above` px over that place down to the minis' top edge, round their corners, so the gaps between them stay open.
 */
export function tuckPath(covers: Cover[], w: number, h: number, above: number): string {
  const px = (n: number) => +n.toFixed(2)
  // how far in from a corner's side each point of its curve lies, as a share of the radius
  const ARC = [0, 1 - Math.cos(Math.PI / 8), 1 - Math.cos(Math.PI / 4), 1 - Math.cos((3 * Math.PI) / 8), 1]
  const marks = covers.flatMap(({ x0, x1, r = 0 }) => [x0, x1, ...(r ? ARC.flatMap(k => [x0 + k * r, x1 - k * r]) : [])])
  const cuts = [...new Set([0, w, ...marks.filter(x => x > 0 && x < w).map(px)])].sort((a, b) => a - b)
  const top = ({ x0, x1, y, r = 0 }: Cover, x: number) => {
    const d = Math.max(0, x0 + r - x, x - (x1 - r))
    return y + r - Math.sqrt(Math.max(0, r * r - d * d))
  }
  const foot: string[] = []
  for (let k = cuts.length - 2; k >= 0; k--) {
    const a = cuts[k], b = cuts[k + 1], mid = (a + b) / 2
    const over = covers.filter(c => c.x0 <= mid && mid <= c.x1)
    const at = (x: number) => px(Math.min(h, ...over.map(c => top(c, x))))
    foot.push(`${b}px ${at(b)}px`, `${a}px ${at(a)}px`)
  }
  return `polygon(0px ${-above}px, ${w}px ${-above}px, ${foot.join(', ')})`
}

/** when a mini turning over is edge-on (of its 300 ms): the back gives way to the face there */
const EDGE = 140 / 300
const backOff = (tile: Element | null | undefined, delay: number) =>
  an(tile?.querySelector('[data-back]'), [{ opacity: 1 }, { opacity: 1, offset: EDGE }, { opacity: 0, offset: EDGE }, { opacity: 0 }], 300, delay, 'linear')

export function Structure({ F, g, st, onPick, flipping, gaps, dealt, highlight, out }: {
  F: Frame; g: TableGeom; st: LotrState; onPick?: (i: number) => void
  flipping?: Map<number, number>; gaps?: number[]; dealt?: boolean; highlight?: number | null
  /** the mini being read, out of the tree: its place stands empty */
  out?: number | null
}) {
  const ch = st.chapter
  const span = AGE_SPAN[ch]
  const mid = (span.cols - 1) / 2
  const { mh, step, top, band } = miniPlan(F, g, ch)
  const hx = g.mw + 4
  const root = useRef<HTMLDivElement>(null)
  const posOf = (s: { x: number; row: number }) => ({ x: Math.round(F.W / 2 + (s.x - mid) * hx - g.mw / 2), y: Math.round(top + s.row * step) })
  // M2: a card nothing covers any more turns over: its back squashes (140 in), its face opens (160 settle at 140),
  // a cream ring flashes once (300 linear at 300)
  useLayoutEffect(() => {
    if (!flipping?.size || !root.current) return
    flipping.forEach((delay, i) => {
      const el = root.current?.querySelector(`[data-tile="${i}"]`)
      an(el, [{ transform: 'scaleX(1)', easing: EASE.in }, { transform: 'scaleX(0)', easing: EASE.settle, offset: EDGE }, { transform: 'scaleX(1)' }], 300, delay, 'linear')
      backOff(el, delay)
      transient(an(el, [{ boxShadow: '0 0 0 0 rgba(243,238,228,0)' }, { boxShadow: '0 0 0 3px rgba(243,238,228,.9)' }, { boxShadow: '0 0 0 0 rgba(243,238,228,0)' }], 300, delay + 300, 'linear'))
    })
  }, [flipping])
  // M31: each card deals face down from the top centre into its slot, top row first (360 settle, 40 apart); face-up ones turn over as they land (300)
  useLayoutEffect(() => {
    if (!dealt || !root.current) return
    st.layout.forEach((s, i) => {
      const el = root.current?.querySelector(`[data-tile="${i}"]`)
      const p = posOf(s)
      const start = { transform: `translate(${F.W / 2 - g.mw / 2 - p.x}px,${g.strT - 60 - p.y}px)`, opacity: 0 }
      if (!s.faceUp) { an(el, [start, { transform: 'none', opacity: 1 }], 360, i * 40, 'settle'); return }
      // one animation for the flight and the turn: two on the same transform would hold the flight still
      const land = 360 / 660
      an(el, [{ ...start, easing: EASE.settle }, { transform: 'none', opacity: 1, easing: EASE.in, offset: land },
        { transform: 'scaleX(0)', opacity: 1, easing: EASE.settle, offset: land + (1 - land) * EDGE }, { transform: 'scaleX(1)', opacity: 1 }], 660, i * 40, 'linear')
      backOff(el, i * 40 + 360)
    })
  }, [dealt]) // eslint-disable-line react-hooks/exhaustive-deps
  const glide = useGlide(g.strT)
  return (
    <div ref={glide} className="abs" style={{ left: 0, top: 0, width: F.W, height: 0 }}>
    <div ref={root} className="abs" data-structure style={{ left: 0, top: 0, width: F.W, height: 0 }}
      aria-label={`Chapter ${['', 'I', 'II', 'III'][ch]}: ${st.layout.filter(s => !s.taken).length} cards left`}>
      <div className="abs disp" style={{ left: 16, top: g.strT, fontSize: F.c ? 28 : 34, lineHeight: 1, color: MUT }}>{['', 'I', 'II', 'III'][ch]}</div>
      {st.layout.map((s, i) => {
        const card = CARDS[s.cardId]
        const gone = s.taken || gaps?.includes(i)
        const av = !gone && s.coveredBy.every(j => st.layout[j]?.taken)
        const cls = gone ? 'mi gone' : s.faceUp ? `mi t-${card.colour}${av ? ' av' : ''}${highlight === i ? ' on' : ''}` : 'mi dn'
        const p = posOf(s)
        const open = !gone && s.faceUp && !!onPick
        return (
          <i key={`${ch}-${i}`} data-tile={i} className={cls} onClick={open ? () => onPick(i) : undefined}
            role={open ? 'button' : undefined} aria-label={open ? cardTitle(card) : undefined}
            style={{ left: p.x, top: p.y, width: g.mw, height: mh, cursor: open ? 'pointer' : undefined, ...(out === i ? { visibility: 'hidden' } : {}) }}>
            {!gone && s.faceUp && <Glyph c={card} mw={g.mw} band={band} />}
            {!gone && s.faceUp && (dealt || flipping?.has(i)) && <span data-back aria-hidden style={{ position: 'absolute', inset: 0, borderRadius: 3, background: '#3A3A44', border: '1px solid #08090F', pointerEvents: 'none' }} />}
          </i>
        )
      })}
    </div>
    </div>
  )
}

// ── the tabs (U.tabs) ────────────────────────────────────────────────────────────────────────────────────────
export type Tab = 'table' | 'map' | 'played' | 'landmarks'
export function Tabs({ F, on, badge, onTab }: { F: Frame; on: Tab; badge: number; onTab: (t: Tab) => void }) {
  if (F.c) return null
  const items: [Tab, 'table' | 'map' | 'played' | 'lm', string][] = [['table', 'table', 'Table'], ['map', 'map', 'Map'], ['played', 'played', 'Everything played'], ['landmarks', 'lm', 'Landmarks']]
  // M27: the lit pill slides to the new tab (220 settle)
  const cw = (F.W - 24 - 3 * 8) / 4
  const idx = Math.max(0, items.findIndex(([t]) => t === on))
  return (
    <nav className="tabs" style={{ top: F.H - F.sb - 46 }} aria-label="Views">
      <span aria-hidden className="pill" style={{ position: 'absolute', left: 0, top: 0, width: cw, height: 46, borderRadius: 12, background: 'rgba(243,238,228,.1)',
        transform: `translateX(${idx * (cw + 8)}px)`, transition: 'transform 220ms cubic-bezier(.2,.8,.2,1)', pointerEvents: 'none' }} />
      {items.map(([t, ic, label]) => (
        <button key={t} data-tab={t} className={t === on ? 'on' : undefined} aria-label={label} aria-current={t === on ? 'page' : undefined} onClick={() => onTab(t)}>
          <Icon name={ic} />{t === 'landmarks' && badge > 0 && <em>{badge}</em>}
        </button>
      ))}
    </nav>
  )
}

// ── the danger strip (D1–D3, M34) ────────────────────────────────────────────────────────────────────────────
export interface Danger { kind: 'race' | 'region' | 'quest'; who: 'me' | 'them'; side: 'fellowship' | 'sauron'; text: ReactNode; mark?: MarkName; races?: Race[]; region?: Region }

/** A player one Race, one Region or two Quest steps from winning (M34), the opponent's first. */
export function findDanger(st: LotrState, me: string, them: string): Danger | null {
  const out: Danger[] = []
  for (const [pid, who] of [[them, 'them'], [me, 'me']] as const) {
    const p = st.players[pid]
    if (!p?.side) continue
    const col = who === 'them' ? EMB : AMB
    const sym = raceSymbols(p)
    const count = new Set(sym.races).size + (sym.eagle ? 1 : 0)
    // the Hobbits' Eagle stands in for any Race: with it, every Race still missing wins
    if (count === 5) {
      const missing = RACES.filter(r => !sym.races.includes(r))
      const names = missing.map(r => r[0].toUpperCase() + r.slice(1))
      const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}` : names[0]
      if (missing.length) out.push({ kind: 'race', who, side: p.side, races: missing, mark: missing.length === 1 ? RACE_MARK[missing[0]] : undefined, text: <>One Race from winning: <span style={{ color: col }}>{list}</span></> })
    }
    const held = REGIONS.filter(r => isPresent(st, pid, r))
    if (held.length === 6) {
      const r = REGIONS.find(x => !held.includes(x))!
      const name = r[0].toUpperCase() + r.slice(1)
      out.push({ kind: 'region', who, side: p.side, region: r, mark: REGION_MARK[r], text: <>One Region from all seven: <span style={{ color: col }}>{name}</span></> })
    }
    if (p.side === 'fellowship' && 14 - p.quest <= 2 && p.quest < 14) {
      const n = 14 - p.quest
      out.push({ kind: 'quest', who, side: p.side, mark: 'parts/mountDoom', text: <><span style={{ color: col }}><Roll value={n} /> {n === 1 ? 'step' : 'steps'}</span> from Mount Doom</> })
    }
    if (p.side === 'sauron' && 14 - p.quest <= 2 && p.quest < 14) {
      const n = 14 - p.quest
      out.push({ kind: 'quest', who, side: p.side, text: <>The Nazgûl are <span style={{ color: col }}><Roll value={n} /> {n === 1 ? 'step' : 'steps'}</span> behind them</> })
    }
  }
  return out[0] ?? null
}

/**
 * The strip stands still from move to move (the user's call), its number rolling: it wipes in only when a new danger
 * appears. `seen` outlives the strip, so coming back from another tab doesn't wipe it again.
 */
export function DangerStrip({ F, g, d, seen }: { F: Frame; g: TableGeom; d: Danger; seen: { current: string | null } }) {
  const e = d.who === 'them'
  const el = useRef<HTMLDivElement>(null)
  const key = `${d.who} ${d.kind}`
  useLayoutEffect(() => {
    if (seen.current === key) return
    seen.current = key
    an(el.current, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 360, 0, 'settle')
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={el} className="dstrip" role="status" style={{
      top: g.capY + (F.c ? 3 : 6), background: e ? 'rgba(229,102,74,.16)' : 'rgba(255,181,71,.14)', boxShadow: `inset 0 0 0 1.5px ${e ? EMB : AMB}`, color: INK,
    }}>
      <Tok side={d.side} s={24} /><span style={{ flex: 1 }}>{d.text}</span>{d.mark && <Mark name={d.mark} size={22} color={e ? EMB : AMB} />}
    </div>
  )
}

// ── a front card with its price (T1) ─────────────────────────────────────────────────────────────────────────
export function FrontCardV2({ F, g, k, n, quick, c, price, short, chainFree, mine, flips = 0, onClick, slot, style, label, arrive }: {
  F: Frame; g: TableGeom; k: number
  /** how many front cards show now (one being read is out of the row) */
  n?: number
  /** make room at once: a read's card is on its way back into the row */
  quick?: boolean
  c: Card; price: number | null; short: boolean; chainFree: boolean; mine: boolean
  /** v3 item 2: how many face-down cards taking it turns over */
  flips?: number
  onClick?: () => void; slot: number; style?: CSSProperties; label: string
  /** it has just joined the row: it flies down from its mini in the tree (read once, as it mounts) */
  arrive?: { from: Box; delay: number }
}) {
  const elRef = useRef<HTMLElement>(null)
  // M48: after a take, the tabs on the cards left re-count at 840: a tab pops in, re-counts, or shrinks out
  // (the user's call: on a card that's moving, the tab changes as it sets off and slides with it, with no pop)
  const [tab, setTab] = useState(flips)
  const tabNow = useRef(tab)
  tabNow.current = tab
  const slides = useRef(false)
  const retab = () => {
    const el = elRef.current?.querySelector('[data-flips]')
    if (!flips && el) {
      an(el, [{ transform: 'translateX(-50%) scale(1)', opacity: 1 }, { transform: 'translateX(-50%) scale(0)', opacity: 0 }], 220, 0, 'in')
      window.setTimeout(() => setTab(0), T(220))
    } else setTab(flips)
  }
  useEffect(() => {
    if (flips === tabNow.current) return
    const t = window.setTimeout(() => { if (flips !== tabNow.current) retab() }, T(840))
    return () => clearTimeout(t)
  }, [flips]) // eslint-disable-line react-hooks/exhaustive-deps
  const popped = useRef(tab)
  useLayoutEffect(() => {
    const was = popped.current
    popped.current = tab
    const slid = slides.current
    slides.current = false
    if (tab && tab !== was && !slid) an(elRef.current?.querySelector('[data-flips]'), [{ transform: 'translateX(-50%) scale(0)' }, { transform: 'translateX(-50%) scale(1.2)', offset: 0.6 }, { transform: 'translateX(-50%) scale(1)' }], 220, 0, 'land')
  }, [tab])
  const { x, y } = frontPos(F, g, k, n)
  const badge = frontBadge(c, price, chainFree)
  const el = elRef
  const last = useRef<{ x: number; y: number; w: number; h: number; rows: number; price: number | null; short: boolean } | null>(null)
  useLayoutEffect(() => {
    const was = last.current
    const now = { x, y, w: g.cw, h: g.ch, rows: g.rows.length, price, short }
    last.current = now
    if (!was && arrive && el.current) {
      const { from: b, delay } = arrive
      const a = an(el.current, [
        { transform: `translate(${b.x - x}px,${b.y - y}px) scale(${b.w / g.cw},${b.h / g.ch})`, transformOrigin: '0 0', opacity: 0, zIndex: 9 },
        { opacity: 1, offset: 0.15, zIndex: 9 },
        { transform: 'none', transformOrigin: '0 0', opacity: 1, zIndex: 9 }], 460, delay, 'settle')
      a?.finished.then(() => a.cancel()).catch(() => {})
    }
    if (!was || !el.current) return
    // M45 (rows merge into one: 420 settle at 240) and M46 (a gap closes: 360 settle at 200), 30 apart, top row first
    if (was.x !== x || was.y !== y || was.w !== now.w) {
      if (flips !== tabNow.current) { slides.current = true; retab() }
      const merge = was.rows > now.rows
      const sx = was.w / now.w, sy = was.h / now.h
      an(el.current, [{ transform: `translate(${was.x - x}px,${was.y - y}px) scale(${sx},${sy})`, transformOrigin: '0 0' }, { transform: 'none', transformOrigin: '0 0' }],
        merge ? 420 : 360, quick ? 0 : (merge ? 240 : 200) + k * 30, 'settle')
    }
    // M39: a price that changes flips (old out up, 160 in; new in from below, 200 land at 140); a card that becomes
    // free glows amber once (400 linear at 340); one you can no longer afford dims its badge (200 at 340)
    if (was.price != null && now.price != null && (was.price !== now.price || was.short !== short)) {
      an(el.current.querySelector('.cb'), [
        { transform: 'translateX(-50%) translateY(0)', opacity: 1 }, { transform: 'translateX(-50%) translateY(-10px)', opacity: 0, offset: 0.44 },
        { transform: 'translateX(-50%) translateY(10px)', opacity: 0, offset: 0.45 }, { transform: 'translateX(-50%) translateY(0)', opacity: 1 }], 360, 0, 'settle')
      if (now.price === 0 && was.price !== 0) {
        an(el.current, [{ boxShadow: '0 4px 0 #08090F' }, { boxShadow: '0 0 0 2.5px #FFB547,0 0 22px rgba(255,181,71,.5),0 4px 0 #08090F' }, { boxShadow: '0 4px 0 #08090F' }], 400, 340, 'linear')
      }
    }
  }, [x, y, g.cw, g.ch, price, short, mine]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <CardFace c={c} x={x} y={y} w={g.cw} h={g.ch} wh="auto" ph={frontPh(g)} badge={badge} badgeShort={short}
      dim={!mine} flips={tab} onClick={onClick} slot={slot} style={{ zIndex: 6, ['--vd' as string]: `${80 + k * 30}ms`, ...style }} label={label} elRef={el} />
  )
}
export const frontPh = (g: TableGeom) => Math.round(Math.min(g.cw * 0.26, 28))
/** A front card's price: it shows on the other player's turn too, over the dimmed card (the user's call, 2026-10-28). */
export function frontBadge(c: Card, price: number | null, chainFree: boolean): ReactNode {
  return price == null ? null : price === 0
    ? <>{chainFree && c.chainFrom && <Mark name={chainMark(c.chainFrom)} size={13} />}Free</>
    : <Coin n={price} size={16} />
}

/** The menu button on the opponent's bar (40 × 40, three dots). */
export function MenuDots({ onClick }: { onClick: () => void }) {
  return <button aria-label="Menu" onClick={onClick} style={{ width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Dots /></button>
}

export { Icon }
export const RACE_ORDER = RACES
