// Tend "Valley Road": the Woods and Mines stops' board, the scratch-off card (SPEC.md section 4, group 4; decision 377).
// One status line ("Dig a square next to an open one" / "N of 56 open"), then the 7 wide, 8 tall card with a column of round
// cost marks down its left (1 for rows 1 to 4, 2 for rows 5 to 8), then the rules. Covered squares are striped foil
// (Woods plum, Mines amber; darker for the 2-action rows); a square that can be dug now has a 3 px gold inner edge and
// shows its cost; open squares are dark and show the find in the valley icons. Digging is usePlay's tapDig, unchanged
// (tendScratch canReveal / isRevealed / actionCost through tendDig.digLook). With no Chop (Mine) task running the card
// is read-only: dimmed, no gold edges, and a banner sends you to your Tasks.
// The Scratch (motion.html): the foil wipes off by clip-path (320 ms, in) while five flakes fall (420 ms); the find
// pops 0.4 to 1.25 to 1 (280 ms, land), then a good arcs to its tile in the hand, a level up to the Shop stop on the
// road, extra actions to the task card. Reduced motion: the foil fades in 120 ms, no flakes, no pop, no flights.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { TendSheet, TendWork } from '../../../../types/tend'
import { actionCost, cellOf, generateScratchCard, SCRATCH_CELLS, SCRATCH_MIX, SCRATCH_COLS, SCRATCH_ROWS, TOP_ROWS, type ScratchArea, type ScratchCell } from '../../../../utils/tend/tendScratch'
import { digCell, digIndex, digLook, FIND, newlyOpened, openCount } from '../../../../utils/tend/tendDig'
import { TEND_FONT } from '../../theme'
import { GoodIcon } from '../icons/GoodIcon'
import { DIG_FIND_AT_MS, DIG_WIPE_MS } from '../../../../utils/tend/tendBeats'
import { tendCue } from '../../sound'
import { EASE, Fx, reduced } from '../motion'
import { VR } from '../palette'
import { flightBetween, useFlights } from './stamp'

export const DIG_BG: Record<ScratchArea, string> = { woods: '#3B2440', mines: '#4A3320' }
const FOIL: Record<ScratchArea, [string, string]> = { woods: ['#B58BB0', '#8F6590'], mines: ['#E9B45E', '#C98A3A'] }
const OPEN_BG: Record<ScratchArea, string> = { woods: '#26172B', mines: '#2E1F12' }
const STRIPES = 'repeating-linear-gradient(60deg,rgba(255,255,255,.2) 0 3px,transparent 3px 9px)'
const UI = TEND_FONT.ui

/** What a dug square sounds like at the pop: a plain good, a gem or geode, an extra action, or a level up. */
const FIND_CUE: Partial<Record<ScratchCell, string>> = { w: 'find', s: 'find', f: 'find', b: 'find', j: 'find', r: 'find', n: 'find', p: 'find', g: 'findRare', o: 'findRare', e: 'findRare', a: 'findRare', '1': 'bonus', '2': 'bonus' }

const foilStyle = (area: ScratchArea, r: number): CSSProperties => ({ backgroundColor: FOIL[area][r < TOP_ROWS ? 0 : 1], backgroundImage: STRIPES })

interface Wipe { key: number; i: number }

export function DigBoard({ sheet, area, work, disabled, onDig, onOpenTasks }: {
  sheet: TendSheet; area: ScratchArea; work: TendWork | null; disabled?: boolean
  onDig: (r: number, c: number) => void
  onOpenTasks: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 360, h: 440 })
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setSize({ w: el.clientWidth, h: el.clientHeight })
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const task = area === 'woods' ? 'chop' : 'mine'
  const Task = area === 'woods' ? 'Chop' : 'Mine'
  const running = work?.task === task
  const left = running && !disabled ? work!.left : null
  const whole = generateScratchCard(sheet.scratch.seed)
  const card = whole[area]
  const route = area === 'woods' ? whole.woodsPath : whole.minesPath
  const marks = sheet.scratch[area]
  const COST_W = 24, GAP = 6, LEG_W = 52
  // squares may be taller than wide so the card fills the panel
  const cw = Math.max(30, Math.floor((size.w - 12 - COST_W - 2 * GAP - LEG_W) / SCRATCH_COLS))
  const ch = Math.max(30, Math.min(Math.floor((size.h - 12 - 34) / SCRATCH_ROWS), Math.floor(cw * 1.5)))
  const cell = Math.min(cw, ch)
  const open = openCount(sheet, area)

  // ---------------------------------------------------------------- the scratch
  const seen = useRef({ seed: sheet.scratch.seed, marks })
  const [wipes, setWipes] = useState<Wipe[]>([])
  const flights = useFlights()
  const sound = useRef<number[]>([])
  useEffect(() => () => { sound.current.forEach(clearTimeout); sound.current = [] }, [])
  useLayoutEffect(() => {
    const prev = seen.current
    seen.current = { seed: sheet.scratch.seed, marks }
    if (prev.seed !== sheet.scratch.seed) return
    const fresh = newlyOpened(prev.marks, marks)
    if (!fresh.length || fresh.length > 2) return
    const now = Date.now()
    setWipes((all) => [...all, ...fresh.map((i, k) => ({ key: now + k, i }))])
    window.setTimeout(() => setWipes((all) => all.filter((w) => !fresh.includes(w.i))), reduced() ? 200 : 760)
    // the scratch at the wipe start, then the find's own sound as its icon pops (the card is this player's own)
    tendCue('dig')
    const found = fresh.map((i) => { const [r, c] = digCell(i); const sq = cellOf(card[r][c]); return sq.up ? 'levelUp' : FIND_CUE[sq.cell] }).find(Boolean)
    if (found) sound.current.push(window.setTimeout(() => tendCue(found), DIG_FIND_AT_MS))
    if (reduced()) return
    for (const i of fresh) {
      const icon = gridRef.current?.querySelector(`[data-find="${i}"]`) as HTMLElement | null
      icon?.animate?.([{ transform: 'scale(.4)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'none' }], { duration: 280, delay: DIG_FIND_AT_MS, easing: EASE.land, fill: 'backwards' })
      const [r, c] = digCell(i)
      const sq = cellOf(card[r][c]), find = FIND[sq.cell]
      // the find travels to its place; a square with the level-up arrow also sends an arrow to the Shop stop
      const trips: Array<{ icon: string; to: 'hand' | 'shop' | 'task' }> = []
      if (find.icon && find.to) trips.push({ icon: find.icon, to: find.to as 'hand' | 'shop' | 'task' })
      if (sq.up) trips.push({ icon: 'up', to: 'shop' })
      trips.forEach((trip, k) => window.setTimeout(() => {
        const from = gridRef.current?.querySelector(`[data-cell="${i}"]`)
        const stage = root.current?.closest('.tv-stage')
        if (!from || !stage) return
        const to = trip.to === 'hand' ? stage.querySelector(`[data-hand-good="${trip.icon}"]`)
          : trip.to === 'shop' ? stage.querySelector('[data-stop="shop"]') : stage.querySelector('[data-task-card]')
        // a good further along the hand row than it shows: bring its tile into view first
        if (to && trip.to === 'hand') to.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
        if (to) flights.add(flightBetween(trip.icon, from.getBoundingClientRect(), to.getBoundingClientRect(), { ms: 480, lift: 80 }))
      }, 600 + k * 220))
    }
  }, [marks, sheet.scratch.seed]) // eslint-disable-line react-hooks/exhaustive-deps

  const cells = []
  for (let r = 0; r < SCRATCH_ROWS; r++) {
    for (let c = 0; c < SCRATCH_COLS; c++) {
      const i = digIndex(r, c)
      const look = digLook(sheet, area, r, c, left)
      const sq = cellOf(card[r][c]), find = FIND[sq.cell]
      const cost = actionCost(r)
      const ok = look === 'can'
      cells.push(
        <button key={i} data-cell={i} type="button" disabled={!ok} onClick={() => onDig(r, c)}
          aria-label={look === 'open' ? `Row ${r + 1}, column ${c + 1}: ${find.name}${sq.up ? ', with a level up' : ''}` : `Row ${r + 1}, column ${c + 1}, ${ok ? `dig for ${cost} action${cost === 1 ? '' : 's'}` : look === 'reachable' && running ? `needs ${cost} actions` : 'covered'}`}
          style={{
            appearance: 'none', position: 'relative', width: cw, height: ch, padding: 0, border: 0, display: 'grid', placeItems: 'center', cursor: ok ? 'pointer' : 'default',
            fontFamily: UI, fontWeight: 800, fontSize: cell >= 44 ? 17 : 15, color: VR.ink,
            ...(look === 'open' ? { background: OPEN_BG[area], boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' } : { ...foilStyle(area, r), boxShadow: ok ? `inset 0 0 0 3px ${VR.gold}` : 'inset 0 0 0 1px rgba(255,255,255,.1)' }),
          }}>
          {look === 'open' && find.icon && <span data-find={i} style={{ display: 'grid' }}><GoodIcon id={find.icon} size={Math.round(cell * 0.64)} label="" /></span>}
          {look === 'open' && sq.up && <span aria-hidden style={{ position: 'absolute', left: 2, top: 2, display: 'grid' }}><GoodIcon id="up" size={Math.round(cell * 0.34)} label="" /></span>}
          {ok && cost}
          {look === 'reachable' && running && <span style={{ opacity: 0.5 }}>{cost}</span>}
        </button>,
      )
    }
  }

  const gridW = SCRATCH_COLS * cw, gridH = SCRATCH_ROWS * ch
  return (
    <div ref={root} style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: 6, color: VR.cream, fontFamily: UI, display: 'flex', flexDirection: 'column' }} aria-label={area === 'woods' ? 'The woods' : 'The mines'}>
      <div style={{ width: COST_W + 2 * GAP + gridW + LEG_W, margin: 'auto', flex: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: 700, fontSize: 13, height: 22, alignItems: 'center', whiteSpace: 'nowrap' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{running ? 'Dig a square next to an open one' : `Look only: no ${Task} task is running`}</span>
          <span style={{ flex: 'none' }}>{open} of {SCRATCH_CELLS} open</span>
        </div>
        <div style={{ display: 'flex', gap: GAP, marginTop: 6 }}>
          <div aria-hidden style={{ width: COST_W, flex: 'none' }}>
            {Array.from({ length: SCRATCH_ROWS }, (_v, r) => (
              <div key={r} style={{ height: ch, display: 'grid', placeItems: 'center' }}>
                <span style={{ width: 24, height: 24, borderRadius: 12, background: VR.cream, color: VR.ink, fontWeight: 800, fontSize: 13, lineHeight: '24px', textAlign: 'center' }}>{actionCost(r)}</span>
              </div>
            ))}
          </div>
          <div style={{ position: 'relative', width: gridW, height: gridH, flex: 'none' }}>
            <div ref={gridRef} role="group" aria-label={`${area === 'woods' ? 'Woods' : 'Mines'} scratch card`} style={{
              display: 'grid', gridTemplateColumns: `repeat(${SCRATCH_COLS}, ${cw}px)`, width: gridW, height: gridH, borderRadius: 8, overflow: 'hidden', background: 'rgba(0,0,0,.25)',
              opacity: running ? 1 : 0.6, position: 'relative', touchAction: 'manipulation',
            }}>
              {cells}
              {wipes.map((w) => {
                const [r, c] = digCell(w.i)
                return (
                  <Fx key={w.key} x={c * cw} y={r * ch} z={3} style={{ position: 'absolute', width: cw, height: ch }} play={(el) => scratch(el)}>
                    <span data-foil style={{ position: 'absolute', inset: 0, ...foilStyle(area, r) }} />
                    {!reduced() && Array.from({ length: 5 }, (_v, q) => (
                      <i key={q} data-flake={q} style={{ position: 'absolute', left: cell * 0.16 + q * cell * 0.16, top: ch * 0.36, width: 7, height: 5, background: VR.cream, borderRadius: 1 }} />
                    ))}
                  </Fx>
                )
              })}
            </div>
            {/* the printed quickest route down, drawn over the card from the start */}
            <svg data-route aria-hidden width={gridW} height={gridH} viewBox={`0 0 ${gridW} ${gridH}`} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', zIndex: 2 }}>
              {/* the line stops short of every route square's middle, so cost marks and finds stay clear */}
              <mask id={`route-${area}`} maskUnits="userSpaceOnUse" x={0} y={0} width={gridW} height={gridH}>
                <rect width={gridW} height={gridH} fill="#fff" />
                {route.map(([r, c], i) => {
                  // room only where something shows: a dug find's icon, or a covered square's small cost digit; plain foil lets the line through
                  const look = digLook(sheet, area, r, c, left)
                  const rad = look === 'open' ? (FIND[cellOf(card[r][c]).cell].icon ? 0.36 : 0.3) : look === 'can' || (look === 'reachable' && running) ? 0.32 : 0
                  return <circle key={i} cx={(c + 0.5) * cw} cy={(r + 0.5) * ch} r={cell * rad} fill="#000" />
                })}
              </mask>
              <line x1={0} x2={gridW} y1={TOP_ROWS * ch} y2={TOP_ROWS * ch} stroke={VR.cream} strokeOpacity={0.55} strokeWidth={2} strokeDasharray="7 5" />
              <g mask={`url(#route-${area})`}>
                <polyline points={route.map(([r, c]) => `${(c + 0.5) * cw},${(r + 0.5) * ch}`).join(' ')} fill="none" stroke={VR.ink} strokeOpacity={0.45} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                <polyline points={route.map(([r, c]) => `${(c + 0.5) * cw},${(r + 0.5) * ch}`).join(' ')} fill="none" stroke={VR.cream} strokeWidth={4} strokeDasharray="5 6" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            </svg>
            {!running && (
              <div style={{
                position: 'absolute', zIndex: 3, left: 6, right: 6, top: '36%', borderRadius: 12, background: VR.cream, color: VR.ink, padding: '9px 10px 9px 12px', display: 'flex', alignItems: 'center', gap: 10,
                fontWeight: 700, fontSize: 13, lineHeight: 1.25, boxShadow: `0 3px 0 ${VR.ink}`, border: `1.5px solid ${VR.ink}`,
              }}>
                <span style={{ flex: 1 }}>No {Task} task is running. Start a {Task} task to dig.</span>
                <button type="button" onClick={onOpenTasks} style={{ appearance: 'none', flex: 'none', height: 44, padding: '0 12px', borderRadius: 10, border: 0, background: VR.ink, color: VR.cream, fontFamily: UI, fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>Open Tasks</button>
              </div>
            )}
          </div>
          {/* what each half hides, like the printed card's key */}
          <div aria-label={`What the ${area === 'woods' ? 'woods' : 'mines'} hide`} style={{ width: LEG_W, flex: 'none' }}>
            {(['top', 'bottom'] as const).map((half) => (
              <div key={half} style={{ height: (SCRATCH_ROWS / 2) * ch, display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 4, borderTop: half === 'bottom' ? `2px dashed rgba(255,255,255,.35)` : undefined, boxSizing: 'border-box' }}>
                {(Object.keys(SCRATCH_MIX[area][half]) as ScratchCell[]).filter((k) => k !== '1' && k !== '2').map((k) => (
                  <span key={k} title={FIND[k].name} style={{ display: 'grid' }}><GoodIcon id={FIND[k].icon!} size={Math.min(26, Math.round(cell * 0.62))} label={FIND[k].name} /></span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      {flights.layer}
    </div>
  )
}

/** The foil wipes off left to right (320 ms, in) while five flakes fall (420 ms). Reduced motion: the foil fades (120 ms). */
function scratch(el: HTMLElement) {
  const foil = el.querySelector('[data-foil]') as HTMLElement | null
  if (!foil?.animate) return
  if (reduced()) { foil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }); return }
  foil.animate([{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }], { duration: DIG_WIPE_MS, easing: EASE.in, fill: 'forwards' })
  el.querySelectorAll<HTMLElement>('[data-flake]').forEach((f, q) => {
    f.animate([
      { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
      { transform: `translate(${(q - 2) * 10}px,${30 + q * 4}px) rotate(${q * 70}deg)`, opacity: 0 },
    ], { duration: 420, delay: q * 30, easing: EASE.in, fill: 'both' })
  })
}
