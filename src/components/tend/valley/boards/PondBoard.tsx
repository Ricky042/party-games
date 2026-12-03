// Tend "Valley Road": the Pond stop's board and the Geode card (SPEC.md section 4, group 5; motion.html "Fishing cast"
// and "A catch flies in"; decision 377). Pond: four place tabs (the river, lake and grotto locked with what opens them),
// the 5 x 5 water grid with white column numbers above and black row numbers at the left, a side column (Roll for me,
// what the rod does, catches left), then the black die (row) and the white die (column), faces 1 2 3 4 5 T, T wild.
// Setting both dice lights the squares they can name (dashed gold); tapping one casts there (usePlay's fishTarget, once
// per Fish task). The rod widens the catch area: the centre has a thick gold edge, the rest a thin one and a gold wash.
// Tapping a lit square with something in it catches it for one fishing action (fishCatch). With no Fish task the card
// is read-only: dimmed, a banner sends you to your Tasks. The Geode card is the same grid and dice on grey: the named
// square opens one geode from the hand for no action (geodeOpen), and its prize flies to the hand.
// The cast (Roll for me): both dice tumble through their faces for 600 ms, then a row beam and a column beam wipe across
// the water (clip-path, 420 ms slide, the column 80 ms later), then the named squares light. A roll that names one
// square casts (or opens the geode) by itself. A catch: the square ticks and the good arcs to its tile in the hand (480
// ms settle), which pulses. Reduced motion: no tumble, no beams, no flights; the dice set and the squares light at once.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { TendSheet, TendWork } from '../../../../types/tend'
import { centresFor, DIE_FACES, FISH_BY_ID, GRID, parseFish, rollDie, type Die, type FishLocation } from '../../../../utils/tend/tendFishing'
import { castFaces, dieNote, newlyCaught, pondCells, pondPlaces, rodNote, type PondCell } from '../../../../utils/tend/tendPond'
import { fishingRod } from '../../../../utils/tend/tendSheet'
import { goodName } from '../../Goods'
import type { PlayApi } from '../../SheetParts'
import { TEND_FONT } from '../../theme'
import { GoodIcon } from '../icons/GoodIcon'
import { CAST_MS, CAST_TICK_MS } from '../../../../utils/tend/tendBeats'
import { tendCue } from '../../sound'
import { an, reduced, transient } from '../motion'
import { VR } from '../palette'
import { flightBetween, useFlights } from './stamp'

export const POND_BG = '#1F5F8A'
export const GEODE_BG = '#4A4458'
const UI = TEND_FONT.ui
const GOLD = VR.gold

const LOOK = {
  pond: { cell: '#2C6F9B', line: '#174A6C', panel: 'rgba(255,255,255,.12)', soft: '#CFE6F4' },
  geode: { cell: '#5C566B', line: '#38333F', panel: 'rgba(255,255,255,.1)', soft: '#DDD8E6' },
} as const

const CSS = `
@keyframes tv-wob{0%{transform:translateY(-3px) rotate(-9deg)}100%{transform:translateY(-3px) rotate(9deg)}}
.tv-water .tv-wob{animation:tv-wob 70ms linear infinite alternate}
@media (prefers-reduced-motion: reduce){.tv-water .tv-wob{animation:none}}
`

/** The board's own measurements, so the grid fits without scrolling where it can. */
function useSize(root: React.RefObject<HTMLElement>, init: { w: number; h: number }) {
  const [size, setSize] = useState(init)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return size
}

/** The cast: dice tumble, then beams wipe across, then `land` sets the dice. Returns the faces lit while tumbling. */
function useCast() {
  const [spin, setSpin] = useState<{ b: number; w: number } | null>(null)
  const [beams, setBeams] = useState<{ key: number; r: number | null; c: number | null } | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const busy = spin !== null || beams !== null
  function cast(land: (b: Die, w: Die) => void, after: (b: Die, w: Die) => void) {
    const b = rollDie(Math.random), w = rollDie(Math.random)
    tendCue('roll')
    if (reduced()) { land(b, w); after(b, w); return }
    let t = 0
    const tick = () => {
      setSpin({ b: (t * 5 + 1) % 6, w: (t * 7 + 2) % 6 })
      t++
      if (t * CAST_TICK_MS < CAST_MS) timers.current.push(window.setTimeout(tick, CAST_TICK_MS))
      else {
        setSpin(null)
        land(b, w)
        setBeams({ key: Date.now(), r: b === 'T' ? null : b - 1, c: w === 'T' ? null : w - 1 })
        timers.current.push(window.setTimeout(() => { setBeams(null); after(b, w) }, 420 + 80 + 140))
      }
    }
    tick()
  }
  return { spin, beams, busy, cast }
}

/** Faces 1 2 3 4 5 T for one die: black faces for the row, cream for the column. */
function DieRow({ name, note, kind, value, fixed, spin, disabled, labelW, onSet }: {
  name: string; note: string; kind: 'black' | 'white'; value: Die | null; fixed: boolean; spin: number | null; disabled: boolean; labelW: number
  onSet: (d: Die) => void
}) {
  const soft = 'rgba(247,241,227,.86)'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: labelW < 84 ? 4 : 5 }}>
      <div style={{ width: labelW, flex: 'none', lineHeight: 1.15 }}>
        <div style={{ fontWeight: 800, fontSize: 13, color: VR.cream }}>{labelW < 60 ? name.replace(' die', '') : name}</div>
        <div style={{ fontWeight: 600, fontSize: 12, color: soft }}>{labelW < 60 ? note.replace('picks the ', '').replace('wild: any ', 'any ') : note}</div>
      </div>
      {DIE_FACES.map((d, i) => {
        const on = spin !== null ? spin === i : value === d
        const dim = fixed && !on
        return (
          <button key={d} type="button" data-tend={`${kind}:${d}`} aria-label={`${name} ${d === 'T' ? 'T, wild' : d}`} aria-pressed={value === d} disabled={disabled || fixed} onClick={() => onSet(d)}
            className={spin === i ? 'tv-wob' : undefined}
            style={{
              appearance: 'none', flex: '1 1 0', minWidth: 44, height: 44, borderRadius: 10, padding: 0, cursor: disabled || fixed ? 'default' : 'pointer',
              fontFamily: UI, fontWeight: 800, fontSize: 18, display: 'grid', placeItems: 'center',
              background: kind === 'black' ? VR.ink : VR.cream, color: kind === 'black' ? VR.cream : VR.ink,
              border: `1.5px solid ${kind === 'black' ? 'rgba(247,241,227,.28)' : VR.ink}`,
              boxShadow: on ? `0 0 0 3px ${GOLD}, 0 3px 0 rgba(0,0,0,.35)` : '0 3px 0 rgba(0,0,0,.3)',
              transform: on ? 'translateY(-3px)' : undefined, opacity: dim ? 0.38 : 1,
              transition: 'transform 160ms cubic-bezier(.2,.8,.2,1), opacity 160ms',
            }}>{d}</button>
        )
      })}
    </div>
  )
}

/** The 5 x 5 card: numbers round it, the squares, the beams over them. */
function WaterGrid({ look, cells, cell, gap, named, beams, dim, onTap, gridRef }: {
  look: keyof typeof LOOK; cells: PondCell[][]; cell: number; gap: number
  /** the row and column the dice name, for the number chips */
  named: { r: number[]; c: number[] }
  beams: { key: number; r: number | null; c: number | null } | null
  dim: boolean
  onTap: (r: number, c: number, cl: PondCell) => void
  gridRef: React.RefObject<HTMLDivElement>
}) {
  const L = LOOK[look]
  const span = GRID * cell + (GRID - 1) * gap
  const NUM = 26
  const chip = (dark: boolean, on: boolean): CSSProperties => ({
    width: 24, height: 24, borderRadius: 7, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13,
    background: dark ? VR.ink : VR.cream, color: dark ? VR.cream : VR.ink, border: `1.5px solid ${dark ? 'rgba(247,241,227,.3)' : VR.ink}`,
    boxShadow: on ? `0 0 0 2.5px ${GOLD}` : 'none', boxSizing: 'border-box',
  })
  const beamRef = (axis: 'r' | 'c') => (el: HTMLDivElement | null) => {
    if (!el || el.dataset.ran) return
    el.dataset.ran = '1'
    const kf = axis === 'r' ? [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }] : [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }]
    an(el, kf, 420, axis === 'c' ? 80 : 0, 'slide')
    an(el, [{ opacity: 1 }, { opacity: 0 }], 200, 520, 'linear', { keep: true })
  }
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `${NUM}px ${span}px`, gridTemplateRows: `${NUM}px ${span}px`, columnGap: 6, rowGap: 4, flex: 'none' }}>
      <span />
      <div aria-hidden style={{ display: 'grid', gridTemplateColumns: `repeat(${GRID}, ${cell}px)`, columnGap: gap, justifyItems: 'center', alignItems: 'center' }}>
        {Array.from({ length: GRID }, (_v, c) => <span key={c} style={chip(false, named.c.includes(c))}>{c + 1}</span>)}
      </div>
      <div aria-hidden style={{ display: 'grid', gridTemplateRows: `repeat(${GRID}, ${cell}px)`, rowGap: gap, justifyItems: 'center', alignItems: 'center' }}>
        {Array.from({ length: GRID }, (_v, r) => <span key={r} style={chip(true, named.r.includes(r))}>{r + 1}</span>)}
      </div>
      <div ref={gridRef} role="group" aria-label="The water" style={{
        position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${GRID}, ${cell}px)`, gap, padding: 0, background: L.line, borderRadius: 9,
        outline: `${gap}px solid ${L.line}`, opacity: dim ? 0.6 : 1, touchAction: 'manipulation',
      }}>
        {cells.map((row, r) => row.map((cl, c) => {
          const tappable = cl.catchable || cl.look === 'pick'
          const lit = cl.look === 'centre' || cl.look === 'area'
          return (
            <button key={`${r}-${c}`} data-water={r * GRID + c} type="button" disabled={!tappable} onClick={() => onTap(r, c, cl)}
              aria-label={`Row ${r + 1}, column ${c + 1}: ${cl.good ? goodName(cl.good) : 'nothing'}${cl.look === 'caught' ? ', caught' : cl.look === 'pick' ? ', cast here' : cl.catchable ? ', catch' : ''}`}
              style={{
                appearance: 'none', position: 'relative', width: cell, height: cell, padding: 0, border: 0, borderRadius: 3, display: 'grid', placeItems: 'center',
                cursor: tappable ? 'pointer' : 'default', background: lit ? `color-mix(in srgb, ${GOLD} 26%, ${L.cell})` : L.cell,
                boxShadow: cl.look === 'centre' ? `inset 0 0 0 3px ${GOLD}` : cl.look === 'area' ? `inset 0 0 0 1.5px ${GOLD}` : undefined,
                outline: cl.look === 'pick' ? `2.5px dashed ${GOLD}` : undefined, outlineOffset: -4,
              }}>
              {cl.good && <span data-water-good style={{ display: 'grid', opacity: cl.look === 'caught' ? 0.38 : 1 }}><GoodIcon id={cl.good} size={Math.round(cell * 0.66)} label="" /></span>}
              {cl.look === 'caught' && (
                <span aria-hidden style={{ position: 'absolute', right: 2, bottom: 2, width: 18, height: 18, borderRadius: 9, background: VR.cream, display: 'grid', placeItems: 'center', border: `1.5px solid ${VR.ink}` }}>
                  <svg width="11" height="11" viewBox="0 0 12 12"><path d="M2 6.5l2.6 2.6L10 3.4" stroke={VR.ink} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
              )}
            </button>
          )
        }))}
        {beams && beams.r !== null && <div key={`r${beams.key}`} ref={beamRef('r')} aria-hidden style={{ position: 'absolute', left: 0, top: beams.r * (cell + gap), width: span, height: cell, borderRadius: 4, pointerEvents: 'none', background: 'linear-gradient(90deg,rgba(255,226,122,.2),rgba(255,226,122,.66),rgba(255,226,122,.2))' }} />}
        {beams && beams.c !== null && <div key={`c${beams.key}`} ref={beamRef('c')} aria-hidden style={{ position: 'absolute', top: 0, left: beams.c * (cell + gap), width: cell, height: span, borderRadius: 4, pointerEvents: 'none', background: 'linear-gradient(180deg,rgba(255,226,122,.2),rgba(255,226,122,.66),rgba(255,226,122,.2))' }} />}
      </div>
    </div>
  )
}

/** A good flies from a water square to its tile in the hand, which pulses as it lands. */
function flyHome(flights: ReturnType<typeof useFlights>, grid: HTMLElement | null, i: number, good: string) {
  if (reduced()) return
  const from = grid?.querySelector(`[data-water="${i}"]`)
  const stage = grid?.closest('.tv-stage')
  const to = stage?.querySelector(`[data-hand-good="${good}"]`) as HTMLElement | null
  if (!from || !to) return
  to.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
  flights.add(flightBetween(good, from.getBoundingClientRect(), to.getBoundingClientRect(), { ms: 480, lift: 70 }))
  window.setTimeout(() => transient(an(to, [{ transform: 'scale(1)' }, { transform: 'scale(1.22)' }, { transform: 'scale(1)' }], 260, 0, 'land')), 470)
}

const sideBox = (bg: string): CSSProperties => ({ borderRadius: 11, background: bg, padding: '7px 8px', fontSize: 12, fontWeight: 600, lineHeight: 1.2, color: VR.cream })

function RollButton({ done, disabled, onClick, height }: { done: boolean; disabled: boolean; onClick: () => void; height: number }) {
  const off = disabled || done
  return (
    <button type="button" disabled={off} onClick={onClick} style={{
      appearance: 'none', width: '100%', height, borderRadius: 12, border: `1.5px solid ${VR.ink}`, background: GOLD, color: VR.ink, cursor: off ? 'default' : 'pointer',
      fontFamily: UI, fontWeight: 800, fontSize: 15, lineHeight: 1.1, boxShadow: off ? 'none' : `0 3px 0 ${VR.ink}`, opacity: off ? 0.45 : 1, padding: '0 4px',
    }}>{done ? 'Rolled' : <>Roll<br />for me</>}</button>
  )
}

/** Sizes for a grid with a side column and two dice rows in `w` × `h`. */
function measure(w: number, h: number, chrome: number) {
  const sideW = w >= 370 ? 92 : 80
  const gap = 2
  const fromW = Math.floor((w - 26 - 6 - 8 - sideW - (GRID - 1) * gap) / GRID)
  const fromH = Math.floor((h - chrome - 26 - 4 - (GRID - 1) * gap) / GRID)
  // the dice faces stay 44 wide: on a narrow board the label column gives way
  return { sideW, gap, cell: Math.max(36, Math.min(56, fromW, fromH)), labelW: w >= 370 ? 84 : Math.max(40, Math.min(66, w - 6 * 44 - 6 * 4)) }
}

// ================================================================= the Pond stop

export function PondBoard({ play, sheet, work, disabled, onOpenTasks }: {
  play: PlayApi; sheet: TendSheet; work: TendWork | null; disabled?: boolean; onOpenTasks: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const size = useSize(root, { w: 360, h: 460 })
  const running = work?.task === 'fish'
  const fished = running ? parseFish(work!.fish) : null
  const places = pondPlaces(sheet)
  const [loc, setLoc] = useState<FishLocation>(fished ? (fished.loc as FishLocation) : 'pond')
  const [black, setBlack] = useState<Die | null>(null)
  const [white, setWhite] = useState<Die | null>(null)
  const { spin, beams, busy, cast } = useCast()
  const flights = useFlights()
  const rod = fishingRod(sheet)
  const note = rodNote(rod)
  const left = running && !disabled ? work!.left : 0
  const place = fished ? fished.loc : loc
  const live = running && !disabled
  // with no Fish task running nothing is named (no stale gold squares once a task is done)
  const faces = fished ? castFaces(fished, black, white) : running ? { black, white } : { black: null, white: null }

  // a new Fish task: fresh dice
  const fishKey = running ? `${work!.from}:${fished ? 'cast' : 'open'}` : 'none'
  const lastKey = useRef(fishKey)
  useEffect(() => {
    if (lastKey.current !== fishKey && (fishKey.endsWith('open') || fishKey === 'none')) { setBlack(null); setWhite(null) }
    lastKey.current = fishKey
  }, [fishKey])

  // a catch flies to the hand
  const seen = useRef(work?.fish)
  useLayoutEffect(() => {
    const prev = seen.current
    seen.current = work?.fish
    const fresh = newlyCaught(prev, work?.fish)
    const f = parseFish(work?.fish)
    if (!f || !fresh.length || fresh.length > 2) return
    tendCue('catch')
    for (const i of fresh) {
      const good = FISH_BY_ID[f.loc]?.grid[Math.floor(i / GRID)][i % GRID]
      if (good) flyHome(flights, gridRef.current, i, good)
    }
  }, [work?.fish]) // eslint-disable-line react-hooks/exhaustive-deps

  const cells = pondCells({ place, rod, fished, black: faces.black, white: faces.white, left })
  const named = fished ? { r: [fished.r], c: [fished.c] } : {
    r: black && black !== 'T' ? [black - 1] : [], c: white && white !== 'T' ? [white - 1] : [],
  }

  function tap(r: number, c: number, cl: PondCell) {
    if (!live || busy) return
    if (cl.catchable) return play.fishCatch(r, c)
    if (cl.look === 'pick' && black && white) play.fishTarget(loc, black, white, r, c)
  }
  function roll() {
    if (!live || fished || busy) return
    cast((b, w) => { setBlack(b); setWhite(w) }, (b, w) => {
      const only = centresFor(b, w)
      if (only.length === 1) play.fishTarget(loc, b, w, only[0][0], only[0][1])
    })
  }

  const m = measure(size.w - 16, size.h - 16, 44 + 8 + 8 + 44 + 6 + 44 + 8 + 18)
  const sideH = m.cell * 2 + m.gap
  return (
    <div ref={root} className="tv-water" style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: 8, color: VR.cream, fontFamily: UI }} aria-label="The pond">
      <style>{CSS}</style>
      {/* the three blocks spread down a tall board (the grid is as wide as it can be) */}
      <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 8 }}>
      {/* the places */}
      <div role="tablist" aria-label="Where to fish" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
        {places.map((p) => {
          const on = p.id === place
          const off = p.locked || (!!fished && !on)
          return (
            <button key={p.id} type="button" role="tab" aria-selected={on} disabled={off} onClick={() => setLoc(p.id)}
              aria-label={p.locked ? `${p.name}, locked: opens from the ${p.opener}` : p.name}
              style={{
                appearance: 'none', minWidth: 0, height: 44, borderRadius: 11, padding: '0 4px', cursor: off ? 'default' : 'pointer', fontFamily: UI,
                background: on ? VR.cream : 'rgba(255,255,255,.12)', color: on ? VR.ink : VR.cream, border: `1.5px solid ${on ? VR.ink : 'transparent'}`,
                boxShadow: on ? `0 3px 0 ${VR.ink}` : 'none', opacity: p.locked ? 0.62 : fished && !on ? 0.5 : 1,
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1.05,
              }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontWeight: 800, fontSize: 14 }}>
                {p.locked && <span aria-hidden style={{ width: 17, height: 17, borderRadius: 9, background: VR.cream, display: 'grid', placeItems: 'center', flex: 'none' }}><GoodIcon id="lock" size={12} label="" /></span>}{p.name}
              </span>
              {p.locked && <span style={{ fontSize: 12, fontWeight: 600 }}>{p.opener}</span>}
            </button>
          )
        })}
      </div>

      {/* the water and the side column */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        <div style={{ position: 'relative' }}>
          <WaterGrid look="pond" cells={cells} cell={m.cell} gap={m.gap} named={named} beams={beams} dim={!running} onTap={tap} gridRef={gridRef} />
          {!running && (
            <div style={{
              position: 'absolute', left: 4, right: -m.sideW - 4, top: '42%', borderRadius: 12, background: VR.cream, color: VR.ink, padding: '8px 8px 8px 12px', display: 'flex', alignItems: 'center', gap: 10,
              fontWeight: 700, fontSize: 13, lineHeight: 1.25, boxShadow: `0 3px 0 ${VR.ink}`, border: `1.5px solid ${VR.ink}`, zIndex: 2,
            }}>
              <span style={{ flex: 1 }}>No Fish task is running. Start a Fish task to cast.</span>
              <button type="button" onClick={onOpenTasks} style={{ appearance: 'none', flex: 'none', height: 44, padding: '0 12px', borderRadius: 10, border: 0, background: VR.ink, color: VR.cream, fontFamily: UI, fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>Open Tasks</button>
            </div>
          )}
        </div>
        <div style={{ width: m.sideW, flex: 'none', paddingTop: 30, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <RollButton done={!!fished} disabled={!live || busy} onClick={roll} height={Math.min(64, Math.max(48, sideH * 0.62))} />
          <div style={sideBox(LOOK.pond.panel)}><b style={{ display: 'block', fontWeight: 800, fontSize: 13 }}>{note.name}</b>{note.area}</div>
          <div style={sideBox(LOOK.pond.panel)}>
            {running
              ? <><b style={{ display: 'block', fontWeight: 800, fontSize: 13 }}>{left} catch{left === 1 ? '' : 'es'}</b>left this task</>
              : <><b style={{ display: 'block', fontWeight: 800, fontSize: 13 }}>Look only</b>{FISH_BY_ID[place]?.name ?? 'Fishing'}</>}
          </div>
        </div>
      </div>

      {/* the dice */}
      <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <DieRow name="Black die" note={dieNote('row', faces.black, fished ? fished.r : null)} kind="black" value={faces.black} fixed={!!fished} spin={spin?.b ?? null}
          disabled={!live || busy} labelW={m.labelW} onSet={setBlack} />
        <DieRow name="White die" note={dieNote('column', faces.white, fished ? fished.c : null)} kind="white" value={faces.white} fixed={!!fished} spin={spin?.w ?? null}
          disabled={!live || busy} labelW={m.labelW} onSet={setWhite} />
      </div>
      <div style={{ marginTop: 8, fontSize: 13, fontWeight: 700, lineHeight: 1.25 }}>
        {fished ? (left ? 'Tap a lit square with something in it to catch it.' : 'No catches left: Done with Fish in the bar.') : 'T is wild: you name any row or column.'}
      </div>
      </div>
      </div>
      {flights.layer}
    </div>
  )
}

// ================================================================= the Geode card

/** The Geode card in its sheet: the same dice name one square; it opens one geode from the hand, no action. */
export function GeodeCard({ play, geodes, disabled }: { play: PlayApi; geodes: number; disabled?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const size = useSize(root, { w: 360, h: 520 })
  const [black, setBlack] = useState<Die | null>(null)
  const [white, setWhite] = useState<Die | null>(null)
  const [opened, setOpened] = useState<{ r: number; c: number; good: string | null } | null>(null)
  const pending = useRef<{ i: number; good: string | null } | null>(null)
  const { spin, beams, busy, cast } = useCast()
  const flights = useFlights()
  const live = !disabled && geodes > 0

  // the prize flies to the hand once it is there
  useLayoutEffect(() => {
    const p = pending.current
    if (!p) return
    pending.current = null
    if (p.good) flyHome(flights, gridRef.current, p.i, p.good)
  }, [geodes]) // eslint-disable-line react-hooks/exhaustive-deps

  const grid = FISH_BY_ID.geode.grid
  const centres = black && white ? centresFor(black, white) : []
  const cells: PondCell[][] = grid.map((row, r) => row.map((good, c) => ({
    good, catchable: false,
    look: live && centres.some(([y, x]) => y === r && x === c) ? 'pick' : opened && opened.r === r && opened.c === c ? 'centre' : 'plain',
  })))
  const named = { r: black && black !== 'T' ? [black - 1] : opened && !black ? [opened.r] : [], c: white && white !== 'T' ? [white - 1] : opened && !white ? [opened.c] : [] }

  function open(b: Die, w: Die, r: number, c: number) {
    const good = grid[r][c]
    pending.current = { i: r * GRID + c, good }
    play.geodeOpen(b, w, r, c)
    setOpened({ r, c, good })
    setBlack(null)
    setWhite(null)
  }
  function tap(r: number, c: number, cl: PondCell) {
    if (!live || busy || cl.look !== 'pick' || !black || !white) return
    open(black, white, r, c)
  }
  function roll() {
    if (!live || busy) return
    setOpened(null)
    cast((b, w) => { setBlack(b); setWhite(w) }, (b, w) => {
      const only = centresFor(b, w)
      if (only.length === 1) open(b, w, only[0][0], only[0][1])
    })
  }

  const m = measure(size.w - 20, 9999, 0)
  const sideH = m.cell * 2 + m.gap
  const side: ReactNode = opened
    ? <><b style={{ display: 'block', fontWeight: 800, fontSize: 13 }}>You got</b>{opened.good ? goodName(opened.good) : 'nothing'}</>
    : <><b style={{ display: 'block', fontWeight: 800, fontSize: 13 }}>{geodes} geode{geodes === 1 ? '' : 's'}</b>in your hand</>
  return (
    <div ref={root} className="tv-water" style={{ borderRadius: 14, background: GEODE_BG, padding: 10, color: VR.cream, fontFamily: UI }} aria-label="The Geode card">
      <style>{CSS}</style>
      <div style={{ fontSize: 13, fontWeight: 700, lineHeight: 1.25, marginBottom: 8 }}>
        {geodes ? 'Set the dice or Roll for me, then tap a gold square. No action needed.' : 'No geode in hand. Mines finds and the Mine track give them.'}
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        <WaterGrid look="geode" cells={cells} cell={m.cell} gap={m.gap} named={named} beams={beams} dim={!geodes} onTap={tap} gridRef={gridRef} />
        <div style={{ width: m.sideW, flex: 'none', paddingTop: 30, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <RollButton done={false} disabled={!live || busy} onClick={roll} height={Math.min(64, Math.max(48, sideH * 0.62))} />
          <div style={sideBox(LOOK.geode.panel)}>{side}</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
        <DieRow name="Black die" note={dieNote('row', black, null)} kind="black" value={black} fixed={false} spin={spin?.b ?? null} disabled={!live || busy} labelW={m.labelW} onSet={(d) => { setOpened(null); setBlack(d) }} />
        <DieRow name="White die" note={dieNote('column', white, null)} kind="white" value={white} fixed={false} spin={spin?.w ?? null} disabled={!live || busy} labelW={m.labelW} onSet={(d) => { setOpened(null); setWhite(d) }} />
      </div>
      {flights.layer}
    </div>
  )
}


