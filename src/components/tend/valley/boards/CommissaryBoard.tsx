// Tend "Valley Road": the Shop stop's board, the Commissary (SPEC.md section 4, group 2; decision 377). The farm ledger
// as a row of painted shopfronts, scrolling inside its frame: the four tracks first (Chop, Mine, Left and Right
// neighbor; each box shows the good it gives, the next one ringed gold), the energy bars with "Use +1", then every farm
// cost area as a shopfront with a striped awning in its family colour, one line per purchase (its real boxes, wrapped
// in rows when long, then the reward and a tick when the line is done). A box a good in hand can pay now has a dashed
// red rim (one pulse when it turns payable); a crossed box is stamped. Tapping a line crosses it through usePlay's
// crossBox, unchanged. The Stamp (motion.html): the good flies from the hand to its box on a 70 px arc (420 ms,
// settle), then the cross lands from 1.6 and -8 degrees (240 ms, land). Reduced motion: no flight, a 120 ms fade.
// Projects and badges (the Orders) are at the Depot.
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CHOP_TRACK, FARM_AREAS, LEFT_NEIGHBOR_TRACK, MINE_TRACK, RIGHT_NEIGHBOR_TRACK, TEND_DICE } from '../../../../data/tend/sheets'
import type { TendCostArea, TendDieKind } from '../../../../types/tendData'
import type { TendSheet } from '../../../../types/tend'
import { areaMarks, lineDone, lineStart } from '../../../../utils/tend/tendAreas'
import { energyUsesLeft } from '../../../../utils/tend/tendSheet'
import { linePayment, lineRows, newlyCrossed, payableSlots } from '../../../../utils/tend/tendShop'
import { goodName } from '../../Goods'
import { rewardLabel, type PlayApi } from '../../SheetParts'
import { TEND_FONT } from '../../theme'
import { TEND_ITEM_BY_ID } from '../../../../data/tend/items'
import { GoodIcon } from '../icons/GoodIcon'
import { arc, EASE, reduced } from '../motion'
import { FAMILY, TINT, VR, type Family } from '../palette'

export const SHOP_BG = '#F3E2C6'
const SOFT = '#5C5670'
const CROSSED = '#E9DCC4'

const CSS = `
@keyframes tv-pay{0%{transform:scale(1)}45%{transform:scale(1.14)}100%{transform:scale(1)}}
.tv-shop .tv-can{animation:tv-pay 520ms ${EASE.settle} 1}
@media (prefers-reduced-motion: reduce){.tv-shop .tv-can{animation:none}}
`

/** Each unlock's mark on its shopfront line. */
const UNLOCK_ICON: Record<string, string> = {
  trellis: 'trellis', 'animal-s': 'hen', 'animal-m': 'sheep', 'animal-l': 'cow', 'tools-tend': 'sprout', 'tools-chop': 'axe', 'tools-mine': 'pick',
  'rod-1': 'hook', 'rod-2': 'hook', 'lure-a': 'hook', 'lure-b': 'hook', river: 'drop', 'energy-1': 'bolt', 'energy-2': 'bolt', 'energy-3': 'bolt',
}
/** The awning's colour by what the area buys: the farm green, tools amber, fishing blue. */
function awningOf(id: string): string {
  if (id === 'trellis' || id.startsWith('animals')) return FAMILY.farm
  if (id.startsWith('tools')) return FAMILY.mining
  if (id.startsWith('energy')) return VR.gold
  return FAMILY.fish
}
/** The awning's right-hand word for a one-line area (a many-line area shows its progress). */
const AWNING_TAG: Record<string, string> = {
  'tools-tend': '+1', 'tools-chop': '+1', 'tools-mine': '+1', 'rod-1': 'plus', 'rod-2': '3 × 3', lure: 'choose 1', bridge: 'River', 'animals-l': '',
}
/** A short line under a one-line shopfront. */
function areaNote(a: TendCostArea): string | null {
  if (a.id === 'animals-l') return `Gives a ${goodName(TEND_DICE['animal-l' as TendDieKind].good)} on faces 2 and R.`
  if (a.id.startsWith('tools-')) return `+1 action on every ${a.id === 'tools-tend' ? 'Tend' : a.id === 'tools-chop' ? 'Chop' : 'Mine'} task.`
  if (a.id === 'rod-1') return 'The catch is a plus.'
  if (a.id === 'rod-2') return 'The catch is a 3 × 3.'
  if (a.id === 'bridge') return 'Opens the River.'
  return null
}

/** A box: the good it costs (or gives) drawn faintly inside; payable has a dashed red rim; crossed is stamped. */
function Box({ id, good, size, state, next }: { id: string; good: string; size: number; state: 'open' | 'can' | 'x'; next?: boolean }) {
  return (
    <span data-box={id} className={state === 'can' ? 'tv-can' : undefined} style={{
      position: 'relative', flex: 'none', width: size, height: size, boxSizing: 'border-box', borderRadius: 7, display: 'grid', placeItems: 'center',
      background: state === 'x' ? CROSSED : '#fff', border: state === 'can' ? `2.5px dashed ${FAMILY.social}` : `1.5px solid ${VR.ink}`,
      boxShadow: next ? `0 0 0 2px ${VR.gold}` : undefined,
    }}>
      <GoodIcon id={good} size={Math.round(size * 0.62)} label="" style={{ opacity: state === 'can' ? 1 : state === 'x' ? 0.5 : 0.55 }} />
      {state === 'x' && (
        <span data-x aria-hidden style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
          <svg width={size} height={size} viewBox="0 0 30 30" style={{ transform: 'rotate(-4deg)' }}>
            <path d="M5 5L25 25M25 5L5 25" stroke={VR.ink} strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </span>
      )}
    </span>
  )
}

interface Flight { key: number; good: string; x: number; y: number; dx: number; dy: number }

export function CommissaryBoard({ play, sheet, tray, disabled, onDepot }: { play: PlayApi; sheet: TendSheet; tray: string[]; disabled?: boolean; onDepot: () => void }) {
  const root = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(360)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const read = () => setW(el.clientWidth)
    read()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const { tapTrack, tapNeighbor, crossBox, tapEnergy, energyBars, edit } = play
  const inner = w - 16
  const trackBox = Math.max(26, Math.min(34, Math.floor((inner - 3 * 9) / 10)))
  const colW = (inner - 8) / 2
  const box = Math.max(26, Math.min(32, Math.floor((colW - 12 - 30 - 9) / 4)))

  // ---------------------------------------------------------------- the stamp
  const pending = useRef<{ area: string; good: string; from: DOMRect | null } | null>(null)
  const seen = useRef<{ marks: Record<string, string>; tracks: Record<string, string> } | null>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const trackMarks = {
    chop: CHOP_TRACK.map((_g, i) => (i < sheet.chop ? '1' : '0')).join(''),
    mine: MINE_TRACK.map((_g, i) => (i < sheet.mine ? '1' : '0')).join(''),
    left: sheet.left, right: sheet.right,
  }
  useLayoutEffect(() => {
    const marks = Object.fromEntries(FARM_AREAS.map((a) => [a.id, areaMarks(sheet, a)]))
    const prev = seen.current
    seen.current = { marks, tracks: trackMarks }
    const el = root.current
    if (!prev || !el) return
    const stamp = (target: Element | null, delay: number) => {
      const x = target?.querySelector('[data-x]') as HTMLElement | null
      if (!x?.animate) return
      if (reduced()) { x.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, delay: Math.min(delay, 120), fill: 'backwards' }); return }
      x.animate([
        { opacity: 0, transform: 'scale(1.6) rotate(-8deg)' },
        { opacity: 1, transform: 'scale(1.6) rotate(-8deg)', offset: 0.02 },
        { opacity: 1, transform: 'none' },
      ], { duration: 240, delay, easing: EASE.land, fill: 'backwards' })
    }
    const p = pending.current
    pending.current = null
    for (const a of FARM_AREAS) {
      const fresh = newlyCrossed(prev.marks[a.id] ?? '', marks[a.id])
      fresh.forEach((i, k) => {
        const target = el.querySelector(`[data-box="${a.id}:${i}"]`)
        const fly = k === 0 && p?.area === a.id && p.from && target && !reduced()
        if (fly) {
          const to = target.getBoundingClientRect()
          const from = p.from!
          setFlights((f) => [...f, { key: Date.now() + Math.random(), good: p.good, x: from.left + from.width / 2, y: from.top + from.height / 2, dx: to.left + to.width / 2 - (from.left + from.width / 2), dy: to.top + to.height / 2 - (from.top + from.height / 2) }])
          stamp(target, 420)
        } else stamp(target, 0)
      })
    }
    for (const [k, v] of Object.entries(trackMarks)) {
      newlyCrossed(prev.tracks[k] ?? '', v).forEach((i) => stamp(el.querySelector(`[data-box="${k}:${i}"]`), 0))
    }
  }) // every render: cheap string compares

  function tapLine(area: TendCostArea, line: number) {
    if (disabled) return
    const pay = linePayment(sheet, tray, area, line)
    if (pay) {
      const stage = root.current?.closest('.tv-stage') ?? document
      const src = stage.querySelector(`[data-hand-good="${pay.good}"]`) ?? (pay.good === 'coin' ? stage.querySelector('[data-coin-chip]') : null)
      pending.current = { area: area.id, good: pay.good, from: src ? src.getBoundingClientRect() : null }
    } else pending.current = null
    crossBox(area, line)
  }

  // ---------------------------------------------------------------- the tracks
  const track = (key: 'chop' | 'mine' | 'left' | 'right', title: string, icon: string, goods: string[], crossed: (i: number) => boolean, onNext: () => void) => {
    const n = goods.filter((_g, i) => crossed(i)).length
    const next = goods.findIndex((_g, i) => !crossed(i))
    const off = disabled || next < 0
    return (
      <div key={key}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 14, height: 22 }}>
          <GoodIcon id={icon} size={18} label="" />{title}
          <span style={{ marginLeft: 'auto', fontSize: 12, fontWeight: 700, color: key === 'left' || key === 'right' ? '#B23A36' : SOFT }}>
            {n} of {goods.length} crossed{next >= 0 ? ` · next ${rewardLabel({ goods: [goods[next]] })}` : ''}
          </span>
        </div>
        <button type="button" disabled={off} onClick={onNext} aria-label={next >= 0 ? `${title}: cross the next box, gain ${goodName(goods[next])}` : `${title}: all crossed`} style={{
          appearance: 'none', display: 'flex', gap: 3, width: '100%', minHeight: 44, alignItems: 'center', padding: 0, border: 0, background: 'none', cursor: off ? 'default' : 'pointer',
        }}>
          {goods.map((g, i) => <Box key={i} id={`${key}:${i}`} good={g} size={trackBox} state={crossed(i) ? 'x' : 'open'} next={i === next && !disabled} />)}
        </button>
      </div>
    )
  }

  // ---------------------------------------------------------------- a shopfront
  const front = (a: TendCostArea, opts: { tag?: string; compact?: boolean } = {}): ReactNode => {
    const marks = areaMarks(sheet, a)
    const done = a.lines.filter((_l, i) => lineDone(sheet, a, i)).length
    const tag = opts.tag ?? (a.lines.length > 1 && !a.exclusive ? `${done} of ${a.lines.length}` : AWNING_TAG[a.id] ?? (done ? 'ready' : ''))
    const note = areaNote(a)
    const bx = opts.compact ? Math.max(22, Math.min(box, Math.floor(((inner - 12) / 3 - 12 - 6) / 3))) : box
    return (
      <div key={a.id} style={{ borderRadius: 10, background: VR.cream, border: `1.5px solid ${VR.ink}`, boxShadow: `0 3px 0 ${VR.ink}`, overflow: 'hidden', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{
          height: 26, flex: 'none', background: awningOf(a.id), backgroundImage: 'repeating-linear-gradient(90deg,rgba(255,255,255,.38) 0 10px,transparent 10px 20px)', color: VR.ink,
          fontWeight: 800, fontSize: 14, lineHeight: '25px', padding: '0 8px', borderBottom: `1.5px solid ${VR.ink}`, display: 'flex', justifyContent: 'space-between', gap: 6, whiteSpace: 'nowrap',
        }}>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.title.replace(' (choose 1)', '').replace(/^Energy bar /, 'Bar ')}</span>
          {tag && <small style={{ fontSize: 12, fontWeight: 700 }}>{tag}</small>}
        </div>
        <div style={{ padding: '2px 0 4px', flex: 1, display: 'flex', flexDirection: 'column' }}>
          {a.lines.map((line, li) => {
            const start = lineStart(a, li)
            const can = new Set(payableSlots(sheet, tray, a, li))
            const full = lineDone(sheet, a, li)
            const rows = lineRows(line.slots.length)
            let at = 0
            const label = `${a.title}${a.lines.length > 1 ? `, line ${li + 1}` : ''}: ${line.slots.map(goodName).join(', ')} for ${rewardLabel(line.reward)}`
            return (
              <button key={li} type="button" disabled={disabled || full} onClick={() => tapLine(a, li)} aria-label={full ? `${label}, done` : label} style={{
                appearance: 'none', display: 'flex', alignItems: 'center', gap: 4, width: '100%', minHeight: 44, padding: '3px 6px', border: 0, background: 'none', cursor: disabled || full ? 'default' : 'pointer', textAlign: 'left',
              }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {rows.map((n, r) => {
                    const from = at
                    at += n
                    return (
                      <span key={r} style={{ display: 'flex', gap: 3 }}>
                        {line.slots.slice(from, from + n).map((g, k) => {
                          const s = from + k
                          return <Box key={s} id={`${a.id}:${start + s}`} good={g} size={bx} state={marks[start + s] === '1' ? 'x' : can.has(s) && !disabled ? 'can' : 'open'} />
                        })}
                      </span>
                    )
                  })}
                </span>
                <span style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 2, flex: 'none' }}>
                  {line.reward.unlock && !a.id.startsWith('energy') && <GoodIcon id={UNLOCK_ICON[line.reward.unlock] ?? 'check'} size={20} label="" />}
                  {full && !a.id.startsWith('energy') && <GoodIcon id="check" size={16} label="done" />}
                </span>
              </button>
            )
          })}
          {note && <div style={{ padding: '0 8px 2px', fontSize: 12, fontWeight: 600, lineHeight: 1.2, color: SOFT }}>{note}</div>}
        </div>
      </div>
    )
  }

  const byId = (id: string) => FARM_AREAS.find((a) => a.id === id)!
  const uses = energyUsesLeft(sheet)
  const sect: CSSProperties = { fontWeight: 800, fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: SOFT, margin: '4px 2px 0' }

  return (
    <div ref={root} className="tv-shop" style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: '6px 8px 14px', display: 'flex', flexDirection: 'column', gap: 6, color: VR.ink, fontFamily: TEND_FONT.ui }}>
      <style>{CSS}</style>
      {track('chop', 'Chop', 'axe', CHOP_TRACK, (i) => i < sheet.chop, () => tapTrack('chop'))}
      {track('mine', 'Mine', 'pick', MINE_TRACK, (i) => i < sheet.mine, () => tapTrack('mine'))}
      {track('left', 'Left neighbor', 'gift', LEFT_NEIGHBOR_TRACK, (i) => sheet.left[i] === '1', () => tapNeighbor('left'))}
      {track('right', 'Right neighbor', 'gift', RIGHT_NEIGHBOR_TRACK, (i) => sheet.right[i] === '1', () => tapNeighbor('right'))}

      <div style={{ ...sect, display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
        <span style={{ flex: 1 }}>Energy bars · +1 action once per task</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
        {[1, 2, 3].map((n) => front(byId(`energy-${n}`), { compact: true }))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, borderRadius: 10, background: VR.cream, border: `1.5px solid ${VR.ink}`, padding: '4px 4px 4px 10px' }}>
        <GoodIcon id="bolt" size={22} label="" />
        <span style={{ flex: 1, fontSize: 13, fontWeight: 700, lineHeight: 1.2 }}>
          {energyBars ? `${uses} use${uses === 1 ? '' : 's'} left on ${energyBars} bar${energyBars === 1 ? '' : 's'}` : 'Cross out a bar to earn uses.'}
        </span>
        <button type="button" disabled={disabled || uses === 0} onClick={tapEnergy} style={{
          appearance: 'none', flex: 'none', height: 44, padding: '0 14px', borderRadius: 11, border: `1.5px solid ${VR.ink}`, background: VR.gold, color: VR.ink,
          fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14, cursor: disabled || uses === 0 ? 'default' : 'pointer', opacity: disabled || uses === 0 ? 0.45 : 1,
          boxShadow: disabled || uses === 0 ? 'none' : `0 3px 0 ${VR.goldShadow}`,
        }}>Use +1</button>
      </div>

      <div style={sect}>Shopfronts</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8, alignItems: 'stretch' }}>
        {['trellis', 'animals-s', 'animals-m', 'animals-l', 'rod-1', 'rod-2', 'tools-tend', 'tools-chop', 'tools-mine', 'lure', 'bridge'].map((id) => front(byId(id)))}
        <div style={{ borderRadius: 10, background: VR.cream, border: `1.5px solid ${VR.ink}`, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ height: 26, background: FAMILY.badge, color: VR.cream, fontWeight: 800, fontSize: 14, lineHeight: '25px', padding: '0 8px', borderBottom: `1.5px solid ${VR.ink}` }}>Orders</div>
          <div style={{ padding: '8px 8px 4px', fontSize: 13, fontWeight: 700, lineHeight: 1.25 }}>Projects and badges are at the Depot.</div>
          <button type="button" onClick={onDepot} style={{ appearance: 'none', alignSelf: 'flex-start', minHeight: 44, padding: '0 8px', border: 0, background: 'none', cursor: 'pointer', fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 13, color: VR.ink, textDecoration: 'underline' }}>Go to the Depot ▸</button>
        </div>
      </div>
      {edit && <div style={{ fontSize: 12, fontWeight: 700, color: SOFT }}>Edit is on: a tapped line crosses its next box even with nothing in hand.</div>}

      {flights.length > 0 && createPortal(
        <>{flights.map((f) => <Fly key={f.key} f={f} onDone={() => setFlights((all) => all.filter((x) => x.key !== f.key))} />)}</>,
        document.body,
      )}
    </div>
  )
}

/** The good on its way to its box: a copy in its family tint, 70 px arc, 420 ms settle. */
function Fly({ f, onDone }: { f: Flight; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const a = ref.current?.animate(arc(f.dx, f.dy, 70, 1, 0.86, 12), { duration: 420, easing: EASE.settle, fill: 'forwards' })
    if (!a) { onDone(); return }
    a.finished.then(onDone, onDone)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const fam = (TEND_ITEM_BY_ID[f.good]?.family ?? (f.good === 'coin' ? 'mining' : 'farm')) as Family
  return (
    <div ref={ref} aria-hidden style={{
      position: 'fixed', left: f.x - 17, top: f.y - 17, width: 34, height: 34, zIndex: 1000, pointerEvents: 'none', borderRadius: 9, display: 'grid', placeItems: 'center',
      background: TINT[fam] ?? '#EFE2C8', border: `1.5px solid ${VR.ink}`, boxShadow: '0 4px 0 rgba(35,32,47,.3)',
    }}>
      <GoodIcon id={f.good} size={26} label="" />
    </div>
  )
}
