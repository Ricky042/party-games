// Duel for Middle-earth, round 2: the table (frames T1, T1r1–T1r6, O1, D1–D3; final_A/lotr/v2/ui.js U.lay, U.table,
// U.road, U.pbar, U.structure, U.tabs). Everything is placed in the phone's px from design's formulas: the sky with
// the braziers and the road, the opponent's bar on top, the chapter's layout, the front cards in rows, your bar, tabs.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Card, LotrState, Race, Region, Skill, TokenPower } from '../../types/lotr'
import { CARDS, RACES, REGIONS, TOKENS } from '../../data/lotrCards'
import { T, an } from './motion'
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
  const capH = danger ? 40 : 0
  const strH = c ? 76 : big ? 104 : 90
  const need = b2 + (c ? 70 : 84) + (c ? 42 : 48) + strH + 26 + capH
  const k = Math.max(1, n)
  const oneW = Math.floor((W - 16 - (k - 1) * gap * 2) / k)
  const rows = k === 1 ? [1] : oneW >= 100 ? [k] : [Math.ceil(k / 2), Math.floor(k / 2)]
  const per = Math.max(...rows), nr = rows.length
  const maxW = k === 1 ? (c ? 150 : 190) : Math.floor((W - 16 - (per - 1) * gap * 2) / per)
  let ch = Math.floor(Math.min(k === 1 ? (c ? 210 : 270) : c ? 130 : 170, (cardB - need - (nr - 1) * rg) / nr))
  const cw = Math.min(maxW, big ? 124 : 116 + (k === 1 ? 80 : 0), Math.round(ch / 1.2))
  ch = Math.round(Math.min(ch, cw * 1.42))
  const cards = cardB - nr * ch - (nr - 1) * rg
  const capY = cards - capH - (c ? 8 : 4)
  const strB = capY - 6
  const strT = strB - strH
  const sky = strT - 12
  const road = sky - (c ? 40 : 46)
  return { bar, barH, ob: F.st + (c ? 0 : 2), obH: c ? 44 : 48, b1, b2, mw, mh, strT, strB, sky, road, capY, rows, cw, ch, cards, rg }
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

export function Bowl({ x, y, mark, lit, extra, scale, shared, id, noMark }: { x: number; y: number; mark: MarkName; lit: Lit; extra?: string; scale?: number; shared?: boolean; id?: string; noMark?: boolean }) {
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
      {shared && <span aria-hidden style={{ position: 'absolute', right: -2, top: 6, width: 7, height: 7, borderRadius: 4, background: EMB, boxShadow: '0 0 0 1.5px #08090F' }} />}
    </div>
  )
}

// ── the road (U.road): Frodo and Sam's 14 steps to Mount Doom, the Nazgûl behind them ─────────────────────────
/**
 * The road is the whole track, twice design's length (the user's call, 2026-10-28): the Nazgûl start on its first
 * space, Frodo and Sam halfway (space 14), Mount Doom at 28. Frodo and Sam carry the Nazgûl along, so the Nazgûl
 * stand `gap` behind them.
 */
export const ROAD_N = 28
export function roadPoints(F: Frame, y0: number): [number, number][] {
  const x1 = 34, x2 = F.W - 52
  return Array.from({ length: ROAD_N + 1 }, (_, i) => [x1 + i * (x2 - x1) / ROAD_N, y0 - 8 * Math.sin(Math.PI * i / ROAD_N)] as [number, number])
}

export function Road({ F, y0, fr, gap, danger, labels = true, style }: {
  F: Frame; y0: number
  /** Frodo and Sam's steps, 0 to 14 */
  fr: number
  /** how far behind them the Nazgûl are */
  gap: number
  danger?: boolean; labels?: boolean; style?: CSSProperties
}) {
  const P = roadPoints(F, y0)
  const half = ROAD_N / 2
  const at = Math.min(ROAD_N, half + fr)
  const nz = Math.max(0, at - gap)
  const frEl = useRef<HTMLDivElement>(null), nzEl = useRef<HTMLDivElement>(null), pulse = useRef<SVGPathElement>(null)
  const last = useRef({ fr: at, nz, gap })
  // the counts under the road roll as the hop lands, not as it leaves
  const [lab, setLab] = useState({ fr, gap })
  useEffect(() => {
    if (lab.fr === fr && lab.gap === gap) return
    const t = window.setTimeout(() => setLab({ fr, gap }), T(240))
    return () => clearTimeout(t)
  }, [fr, gap]) // eslint-disable-line react-hooks/exhaustive-deps
  // M9: a token hops one space, up 12 px and over (280 land); M33: the gap closing to 3, 2 or 1
  useLayoutEffect(() => {
    const was = last.current
    last.current = { fr: at, nz, gap }
    const hop = (el: HTMLDivElement | null, from: number, to: number) => {
      if (from === to || !el) return
      const dx = P[from][0] - P[to][0], dy = P[from][1] - P[to][1]
      an(el, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx / 2}px,${dy / 2 - 12}px)` }, { transform: 'none' }], 280, 0, 'land')
    }
    hop(frEl.current, was.fr, at)
    hop(nzEl.current, was.nz, nz)
    if (gap < was.gap && gap <= 3 && gap >= 1) {
      const n = gap === 3 ? 1 : 2
      const kf: Keyframe[] = [{ opacity: 0 }]
      for (let i = 0; i < n; i++) kf.push({ opacity: 0.6 }, { opacity: 0 })
      an(pulse.current, kf, gap === 3 ? 400 : 800, 0, 'sine')
      if (gap === 1) {
        const dx = P[at][0] > P[nz][0] ? 4 : -4
        an(nzEl.current, [{ transform: 'none' }, { transform: `translateX(${dx}px)` }, { transform: 'none' }], 300, 280, 'sine', { iterations: 3 })
      }
    }
  }, [at, nz, gap]) // eslint-disable-line react-hooks/exhaustive-deps
  const seg = (a: number, b: number) => P.slice(a, b + 1).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  const col = danger ? EMB : AMB
  const ts = F.c ? 30 : 34
  // "n apart" sits between the two, kept clear of "n to Mount Doom" at the right
  const mid = Math.min((P[nz][0] + P[at][0]) / 2, F.W - 186)
  // each character's bonus spaces, 3, 6, 9 and 12 of its own steps on: Frodo and Sam's from the halfway space, the
  // Nazgûl's from where they would stand had they not taken a step
  const bonus = new Set([3, 6, 9, 12].flatMap(k => [half + k, at - half + k]))
  const glide = useGlide(y0)
  return (
    <div ref={glide} className="abs" style={{ left: 0, top: 0, width: F.W, height: 0, ...style }} data-road>
      <svg className="abs" style={{ left: 0, top: 0, overflow: 'visible' }} width={F.W} height={10} aria-hidden>
        <path d={seg(0, ROAD_N)} stroke={INK} strokeOpacity=".55" strokeWidth="2" strokeDasharray="1.5 6" strokeLinecap="round" fill="none" />
        <path data-gapline d={seg(nz, at)} stroke={col} strokeWidth={danger || gap <= 2 ? 5 : 3.5} strokeLinecap="round" fill="none" />
        {danger && <path d={seg(nz, at)} stroke={EMB} strokeWidth="14" strokeOpacity=".25" strokeLinecap="round" fill="none" />}
        <path ref={pulse} d={seg(nz, at)} stroke={EMB} strokeWidth="10" strokeLinecap="round" fill="none" opacity="0" />
        {P.map((p, i) => i === nz || i === at ? null : bonus.has(i)
          ? <rect key={i} x={p[0] - 3.5} y={p[1] - 3.5} width="7" height="7" transform={`rotate(45 ${p[0]} ${p[1]})`} fill={BG} stroke={INK} strokeWidth="1.5" />
          : <circle key={i} cx={p[0]} cy={p[1]} r={i === half ? 3.6 : 2.6} fill={BG} stroke={INK} strokeWidth="1.5" />)}
      </svg>
      <div className="abs" style={{ left: F.W - 44, top: P[ROAD_N][1] - 24 }}><Mark name="parts/mountDoom" size={22} color={EMB} /></div>
      <div ref={nzEl} className="abs" data-tok="naz" style={{ left: P[nz][0] - ts / 2, top: P[nz][1] - ts / 2 }}><Tok side="sauron" s={ts} /></div>
      <div ref={frEl} className="abs" data-tok="fr" style={{ left: P[at][0] - ts / 2, top: P[at][1] - ts / 2 }}><Tok side="fellowship" s={ts} /></div>
      {labels && <>
        <div className="abs" data-gap style={{ left: mid - 50, top: P[nz][1] + (F.c ? 16 : 20), width: 100, textAlign: 'center', font: `800 ${danger ? 16 : 14}px/1 'Work Sans'`, color: col }}><Roll value={lab.gap} /> apart</div>
        <div className="abs" data-togo style={{ left: F.W - 52 - 120, top: P[ROAD_N - 1][1] + (F.c ? 16 : 20), width: 150, textAlign: 'right', font: "700 13px/1 'Work Sans'", color: INK }}><Roll value={14 - lab.fr} /> to Mount Doom</div>
      </>}
    </div>
  )
}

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
 * chains to "+n", then the choice cards, then all but the first Alliance token.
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
      {!noChains && chains.length > 0 && (
        <span className="chip" style={{ gap: 4, padding: '0 9px', flex: 'none', color: MUT }}>
          {chains.map((k, i) => k[0] === '+' ? <b key={i} style={{ font: "800 12px 'Work Sans'" }}>{k}</b> : <Mark key={i} name={chainMark(k)} size={sz - 1} />)}
        </span>
      )}
      {/* M13: an Alliance token kept lands at the end of the chips, 26 px */}
      {info.tokens.length > 0 && (
        <span data-tokens style={{ display: 'flex', gap: 3, flex: 'none', alignItems: 'center' }}>
          {(level >= 4 ? info.tokens.slice(0, 1) : info.tokens).map(t => (
            <span key={t} className="seal" style={{ width: 26, height: 26, borderWidth: 1.5, boxShadow: '0 2px 0 #08090F' }}>
              <Mark name={RACE_MARK[t === 'hobbitsEagle' ? 'eagle' : TOKENS[t].race]} size={13} />
            </span>
          ))}
          {level >= 4 && info.tokens.length > 1 && <b style={{ font: "800 12px 'Work Sans'", color: MUT }}>+{info.tokens.length - 1}</b>}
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
  const sig = `${info.skills.length}.${info.choices.length}.${info.chains.length}.${info.tokens.length}.${F.W}`
  useLayoutEffect(() => { setLevel(0) }, [sig])
  useLayoutEffect(() => {
    const el = chipsEl.current
    if (el && el.scrollWidth > el.clientWidth + 1 && level < 4) setLevel(l => l + 1)
  }, [level, sig])
  return (
    <>
      <div className="abs" {...(bottom ? { 'data-tray': true } : { 'data-opp': true })} style={{
        left: 0, top: y, width: F.W, height: h, zIndex: 3,
        ...(bottom
          ? { background: BG, borderTop: `1.5px solid ${on ? AMB : 'rgba(243,238,228,.14)'}` }
          : { background: 'rgba(8,9,15,.35)', borderBottom: `1.5px solid ${on ? EMB : 'rgba(243,238,228,.1)'}` }),
      }}>
        {/* M37: their bar's ember wash breathes while they think */}
        {on && !bottom && <div className="wash" style={{ position: 'absolute', inset: 0, background: 'rgba(229,102,74,.12)' }} />}
      </div>
      <div data-bar={bottom ? 'me' : 'them'} className={`abs${waiting ? ' waiting' : ''}`} style={{ left: 12, top: y + (h - (ts + 4)) / 2, width: F.W - 24, height: ts + 4, display: 'flex', alignItems: 'center', gap: 8, zIndex: 4 }}>
        <span data-bartok style={{ display: 'flex' }}><Tok side={side} s={ts} ring={on ? ring : null} /></span>
        {name && <span style={{ font: `700 ${F.c ? 15 : 17}px/1 'Work Sans'`, whiteSpace: 'nowrap' }}>{name}{away && <span style={{ fontWeight: 500, color: MUT }}> · away</span>}</span>}
        {on && !bottom && <span className="think on" style={{ margin: '0 2px' }} aria-label="thinking"><i /><i /><i /></span>}
        <span ref={chipsEl} data-chips style={{ flex: 1, minWidth: 0, display: 'flex', gap: 5, overflow: 'hidden' }}>
          <Chips info={info} sz={F.c ? 14 : 16} tight={F.W < 430} noChains={F.c && !!name} level={level} />
        </span>
        <span data-coin={coinKey} style={{ display: 'flex' }}><RollCoin n={info.coins} size={30} /></span>
        {right}
      </div>
    </>
  )
}

// ── the structure (U.structure) ──────────────────────────────────────────────────────────────────────────────
export function Structure({ F, g, st, onPick, flipping, gaps, dealt, highlight }: {
  F: Frame; g: TableGeom; st: LotrState; onPick?: (i: number) => void
  flipping?: Map<number, number>; gaps?: number[]; dealt?: boolean; highlight?: number | null
}) {
  const ch = st.chapter
  const span = AGE_SPAN[ch]
  const mid = (span.cols - 1) / 2
  const nRows = span.rows
  // v3 item 4: every row keeps a strip at least 13 px tall (11 at 375) for its marks; the minis grow shorter to make
  // room, and the stack can grow up into the sky's foot
  const minB = F.c ? 11 : 13, avail = g.strB - g.strT
  const mh = Math.round(Math.max(g.mh * 0.7, Math.min(g.mh, avail - minB * (nRows - 1))))
  const step = Math.max(minB, (avail - mh) / (nRows - 1))
  const top = g.strB - mh - step * (nRows - 1)
  const band = Math.floor(Math.min(step, mh))
  const hx = g.mw + 4
  const root = useRef<HTMLDivElement>(null)
  const posOf = (s: { x: number; row: number }) => ({ x: Math.round(F.W / 2 + (s.x - mid) * hx - g.mw / 2), y: Math.round(top + s.row * step) })
  // M2: a card nothing covers any more turns over: its back squashes (140 in), its face opens (160 settle at 140),
  // a cream ring flashes once (300 linear at 300)
  useLayoutEffect(() => {
    if (!flipping?.size || !root.current) return
    flipping.forEach((delay, i) => {
      const el = root.current?.querySelector(`[data-tile="${i}"]`)
      an(el, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)', offset: 0.47 }, { transform: 'scaleX(1)' }], 300, delay, 'settle')
      an(el, [{ boxShadow: '0 0 0 0 rgba(243,238,228,0)' }, { boxShadow: '0 0 0 3px rgba(243,238,228,.9)' }, { boxShadow: '0 0 0 0 rgba(243,238,228,0)' }], 300, delay + 300, 'linear')
    })
  }, [flipping])
  // M31: each card deals from the top centre into its slot, top row first (360 settle, 40 apart); face-up ones flip as they land (300)
  useLayoutEffect(() => {
    if (!dealt || !root.current) return
    st.layout.forEach((s, i) => {
      const el = root.current?.querySelector(`[data-tile="${i}"]`)
      const p = posOf(s)
      an(el, [{ transform: `translate(${F.W / 2 - g.mw / 2 - p.x}px,${g.strT - 60 - p.y}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 360, i * 40, 'settle')
      if (s.faceUp) an(el, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)', offset: 0.47 }, { transform: 'scaleX(1)' }], 300, i * 40 + 360, 'settle')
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
            style={{ left: p.x, top: p.y, width: g.mw, height: mh, cursor: open ? 'pointer' : undefined }}>
            {!gone && s.faceUp && <Glyph c={card} mw={g.mw} band={band} />}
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
export interface Danger { who: 'me' | 'them'; side: 'fellowship' | 'sauron'; text: ReactNode; mark?: MarkName; races?: Race[]; region?: Region }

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
      if (missing.length) out.push({ who, side: p.side, races: missing, mark: missing.length === 1 ? RACE_MARK[missing[0]] : undefined, text: <>One Race from winning: <span style={{ color: col }}>{list}</span></> })
    }
    const held = REGIONS.filter(r => isPresent(st, pid, r))
    if (held.length === 6) {
      const r = REGIONS.find(x => !held.includes(x))!
      const name = r[0].toUpperCase() + r.slice(1)
      out.push({ who, side: p.side, region: r, mark: REGION_MARK[r], text: <>One Region from all seven: <span style={{ color: col }}>{name}</span></> })
    }
    if (p.side === 'fellowship' && 14 - p.quest <= 2 && p.quest < 14) {
      const n = 14 - p.quest
      out.push({ who, side: p.side, mark: 'parts/mountDoom', text: <><span style={{ color: col }}>{n} {n === 1 ? 'step' : 'steps'}</span> from Mount Doom</> })
    }
    if (p.side === 'sauron' && 14 - p.quest <= 2 && p.quest < 14) {
      const n = 14 - p.quest
      out.push({ who, side: p.side, text: <>The Nazgûl are <span style={{ color: col }}>{n} {n === 1 ? 'step' : 'steps'}</span> behind them</> })
    }
  }
  return out[0] ?? null
}

export function DangerStrip({ F, g, d }: { F: Frame; g: TableGeom; d: Danger }) {
  const e = d.who === 'them'
  return (
    <div className="dstrip" role="status" style={{
      top: g.capY + (F.c ? 3 : 6), background: e ? 'rgba(229,102,74,.16)' : 'rgba(255,181,71,.14)', boxShadow: `inset 0 0 0 1.5px ${e ? EMB : AMB}`, color: INK,
      animation: 'lotr-wipe 360ms cubic-bezier(.2,.8,.2,1) both',
    }}>
      <Tok side={d.side} s={24} /><span style={{ flex: 1 }}>{d.text}</span>{d.mark && <Mark name={d.mark} size={22} color={e ? EMB : AMB} />}
    </div>
  )
}

// ── a front card with its price (T1) ─────────────────────────────────────────────────────────────────────────
export function FrontCardV2({ F, g, k, n, quick, c, price, short, chainFree, mine, flips = 0, onClick, slot, style, label }: {
  F: Frame; g: TableGeom; k: number
  /** how many front cards show now (one being read is out of the row) */
  n?: number
  /** make room at once: a read's card is on its way back into the row */
  quick?: boolean
  c: Card; price: number | null; short: boolean; chainFree: boolean; mine: boolean
  /** v3 item 2: how many face-down cards taking it turns over */
  flips?: number
  onClick?: () => void; slot: number; style?: CSSProperties; label: string
}) {
  const elRef = useRef<HTMLElement>(null)
  // M48: after a take, the tabs on the cards left re-count at 840: a tab pops in, re-counts, or shrinks out
  const [tab, setTab] = useState(flips)
  useEffect(() => {
    if (flips === tab) return
    const t = window.setTimeout(() => {
      const el = elRef.current?.querySelector('[data-flips]')
      if (!flips && el) {
        an(el, [{ transform: 'translateX(-50%) scale(1)', opacity: 1 }, { transform: 'translateX(-50%) scale(0)', opacity: 0 }], 220, 0, 'in')
        window.setTimeout(() => setTab(0), T(220))
      } else setTab(flips)
    }, T(840))
    return () => clearTimeout(t)
  }, [flips]) // eslint-disable-line react-hooks/exhaustive-deps
  const popped = useRef(tab)
  useLayoutEffect(() => {
    const was = popped.current
    popped.current = tab
    if (tab && tab !== was) an(elRef.current?.querySelector('[data-flips]'), [{ transform: 'translateX(-50%) scale(0)' }, { transform: 'translateX(-50%) scale(1.2)', offset: 0.6 }, { transform: 'translateX(-50%) scale(1)' }], 220, 0, 'land')
  }, [tab])
  const { x, y } = frontPos(F, g, k, n)
  const badge = frontBadge(c, price, chainFree)
  const el = elRef
  const last = useRef<{ x: number; y: number; w: number; h: number; rows: number; price: number | null; short: boolean } | null>(null)
  useLayoutEffect(() => {
    const was = last.current
    const now = { x, y, w: g.cw, h: g.ch, rows: g.rows.length, price, short }
    last.current = now
    if (!was || !el.current) return
    // M45 (rows merge into one: 420 settle at 240) and M46 (a gap closes: 360 settle at 200), 30 apart, top row first
    if (was.x !== x || was.y !== y || was.w !== now.w) {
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
