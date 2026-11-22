// Tend "Valley Road": the Woods and Mines stops' board, the scratch-off card (SPEC.md section 4, group 4; decision 377).
// One status line ("Dig a square next to an open one" / "N of 49 open"), then the 7 x 7 card with a column of round
// cost marks down its left (1 for rows 1 to 3, 2 for rows 4 to 7), then the rules. Covered squares are striped foil
// (Woods plum, Mines amber; darker for the 2-action rows); a square that can be dug now has a 3 px gold inner edge and
// shows its cost; open squares are dark and show the find in the valley icons. Digging is usePlay's tapDig, unchanged
// (tendScratch canReveal / isRevealed / actionCost through tendDig.digLook). With no Chop (Mine) task running the card
// is read-only: dimmed, no gold edges, and a banner sends you to your Tasks.
// The Scratch (motion.html): the foil wipes off by clip-path (320 ms, in) while five flakes fall (420 ms); the find
// pops 0.4 to 1.25 to 1 (280 ms, land), then a good arcs to its tile in the hand, a level up to the Shop stop on the
// road, extra actions to the task card. Reduced motion: the foil fades in 120 ms, no flakes, no pop, no flights.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { TendSheet, TendWork } from '../../../../types/tend'
import { actionCost, generateScratchCard, SCRATCH_SIZE, TOP_ROWS, type ScratchArea, type ScratchCell } from '../../../../utils/tend/tendScratch'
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
const FIND_CUE: Partial<Record<ScratchCell, string>> = { w: 'find', s: 'find', f: 'find', b: 'find', g: 'findRare', o: 'findRare', m: 'bonus', '1': 'bonus', '2': 'bonus', u: 'levelUp' }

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
  const card = generateScratchCard(sheet.scratch.seed)[area]
  const marks = sheet.scratch[area]
  const COST_W = 28, GAP = 8
  const cell = Math.max(34, Math.min(56, Math.floor((size.w - 16 - COST_W - GAP) / SCRATCH_SIZE), Math.floor((size.h - 16 - 30) / SCRATCH_SIZE)))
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
    const found = fresh.map((i) => { const [r, c] = digCell(i); return FIND_CUE[card[r][c] as ScratchCell] }).find(Boolean)
    if (found) sound.current.push(window.setTimeout(() => tendCue(found), DIG_FIND_AT_MS))
    if (reduced()) return
    for (const i of fresh) {
      const icon = gridRef.current?.querySelector(`[data-find="${i}"]`) as HTMLElement | null
      icon?.animate?.([{ transform: 'scale(.4)' }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'none' }], { duration: 280, delay: DIG_FIND_AT_MS, easing: EASE.land, fill: 'backwards' })
      const [r, c] = digCell(i)
      const find = FIND[card[r][c] as ScratchCell]
      if (!find.icon || !find.to) continue
      window.setTimeout(() => {
        const from = gridRef.current?.querySelector(`[data-cell="${i}"]`)
        const stage = root.current?.closest('.tv-stage')
        if (!from || !stage) return
        const to = find.to === 'hand' ? stage.querySelector(`[data-hand-good="${find.icon}"]`)
          : find.to === 'shop' ? stage.querySelector('[data-stop="shop"]') : stage.querySelector('[data-task-card]')
        // a good further along the hand row than it shows: bring its tile into view first
        if (to && find.to === 'hand') to.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
        if (to) flights.add(flightBetween(find.icon!, from.getBoundingClientRect(), to.getBoundingClientRect(), { ms: 480, lift: 80 }))
      }, 600)
    }
  }, [marks, sheet.scratch.seed]) // eslint-disable-line react-hooks/exhaustive-deps

  const cells = []
  for (let r = 0; r < SCRATCH_SIZE; r++) {
    for (let c = 0; c < SCRATCH_SIZE; c++) {
      const i = digIndex(r, c)
      const look = digLook(sheet, area, r, c, left)
      const find = FIND[card[r][c] as ScratchCell]
      const cost = actionCost(r)
      const ok = look === 'can'
      cells.push(
        <button key={i} data-cell={i} type="button" disabled={!ok} onClick={() => onDig(r, c)}
          aria-label={look === 'open' ? `Row ${r + 1}, column ${c + 1}: ${find.name}` : `Row ${r + 1}, column ${c + 1}, ${ok ? `dig for ${cost} action${cost === 1 ? '' : 's'}` : look === 'reachable' && running ? `needs ${cost} actions` : 'covered'}`}
          style={{
            appearance: 'none', position: 'relative', width: cell, height: cell, padding: 0, border: 0, display: 'grid', placeItems: 'center', cursor: ok ? 'pointer' : 'default',
            fontFamily: UI, fontWeight: 800, fontSize: cell >= 44 ? 17 : 15, color: VR.ink,
            ...(look === 'open' ? { background: OPEN_BG[area], boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' } : { ...foilStyle(area, r), boxShadow: ok ? `inset 0 0 0 3px ${VR.gold}` : 'inset 0 0 0 1px rgba(255,255,255,.1)' }),
          }}>
          {look === 'open' && find.icon && <span data-find={i} style={{ display: 'grid' }}><GoodIcon id={find.icon} size={Math.round(cell * 0.64)} label="" /></span>}
          {ok && cost}
          {look === 'reachable' && running && <span style={{ opacity: 0.5 }}>{cost}</span>}
        </button>,
      )
    }
  }

  const gridW = SCRATCH_SIZE * cell
  return (
    <div ref={root} style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: 8, color: VR.cream, fontFamily: UI, display: 'flex', flexDirection: 'column' }} aria-label={area === 'woods' ? 'The woods' : 'The mines'}>
      <div style={{ width: COST_W + GAP + gridW, margin: 'auto', flex: 'none' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontWeight: 700, fontSize: 13, height: 22, alignItems: 'center', whiteSpace: 'nowrap' }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{running ? 'Dig a square next to an open one' : `Look only: no ${Task} task is running`}</span>
          <span style={{ flex: 'none' }}>{open} of 49 open</span>
        </div>
        <div style={{ display: 'flex', gap: GAP, marginTop: 6 }}>
          <div aria-hidden style={{ width: COST_W, flex: 'none' }}>
            {Array.from({ length: SCRATCH_SIZE }, (_v, r) => (
              <div key={r} style={{ height: cell, display: 'grid', placeItems: 'center' }}>
                <span style={{ width: 28, height: 28, borderRadius: 14, background: VR.cream, color: VR.ink, fontWeight: 800, fontSize: 14, lineHeight: '28px', textAlign: 'center' }}>{actionCost(r)}</span>
              </div>
            ))}
          </div>
          <div style={{ position: 'relative', width: gridW, height: gridW, flex: 'none' }}>
            <div ref={gridRef} role="group" aria-label={`${area === 'woods' ? 'Woods' : 'Mines'} scratch card`} style={{
              display: 'grid', gridTemplateColumns: `repeat(${SCRATCH_SIZE}, ${cell}px)`, width: gridW, height: gridW, borderRadius: 8, overflow: 'hidden', background: 'rgba(0,0,0,.25)',
              opacity: running ? 1 : 0.6, position: 'relative', touchAction: 'manipulation',
            }}>
              {cells}
              {wipes.map((w) => {
                const [r, c] = digCell(w.i)
                return (
                  <Fx key={w.key} x={c * cell} y={r * cell} z={3} style={{ position: 'absolute', width: cell, height: cell }} play={(el) => scratch(el)}>
                    <span data-foil style={{ position: 'absolute', inset: 0, ...foilStyle(area, r) }} />
                    {!reduced() && Array.from({ length: 5 }, (_v, q) => (
                      <i key={q} data-flake={q} style={{ position: 'absolute', left: cell * 0.16 + q * cell * 0.16, top: cell * 0.36, width: 7, height: 5, background: VR.cream, borderRadius: 1 }} />
                    ))}
                  </Fx>
                )
              })}
            </div>
            {!running && (
              <div style={{
                position: 'absolute', left: 6, right: 6, top: '36%', borderRadius: 12, background: VR.cream, color: VR.ink, padding: '9px 10px 9px 12px', display: 'flex', alignItems: 'center', gap: 10,
                fontWeight: 700, fontSize: 13, lineHeight: 1.25, boxShadow: `0 3px 0 ${VR.ink}`, border: `1.5px solid ${VR.ink}`,
              }}>
                <span style={{ flex: 1 }}>No {Task} task is running. Start a {Task} task to dig.</span>
                <button type="button" onClick={onOpenTasks} style={{ appearance: 'none', flex: 'none', height: 44, padding: '0 12px', borderRadius: 10, border: 0, background: VR.ink, color: VR.cream, fontFamily: UI, fontWeight: 800, fontSize: 14, cursor: 'pointer' }}>Open Tasks</button>
              </div>
            )}
          </div>
        </div>
        <div style={{ marginTop: 10, fontSize: 13, fontWeight: 500, lineHeight: 1.3 }}>
          <b style={{ fontWeight: 800 }}>Rows 1 to 3 cost 1 action, rows 4 to 7 cost 2.</b>{' '}
          {area === 'woods'
            ? 'Logs and stumps go to the hand. A green arrow raises Chop. A mushroom gives +1 action and a coin. The bottom row opens the Lake.'
            : 'Fossils, bones and gems go to the hand. A green arrow raises Mine. A geode opens on the Geode card. The bottom row opens the Grotto.'}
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
