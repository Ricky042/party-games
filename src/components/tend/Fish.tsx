// Tend: the fishing and geode overlay. Pick a place, set the black and white dice (tap the faces you rolled, or Roll for
// me; the logo is a 1 and wild), then tap a square. Fish: one rolled square, widened by your rod; each catch costs a fishing
// action, never the same square twice. Geode: the dice name one square of the Geode card, no action. Presentational:
// FarmSheet runs the moves (tendFishing.ts) and saves. Dice are local: the roll is fixed once the target is set.
import { useState } from 'react'
import { catchArea, centresFor, FISH_BY_ID, GRID, parseFish, rollDie, DIE_FACES, type Die, type FishLocation } from '../../utils/tend/tendFishing'
import type { TendWork } from '../../types/tend'
import { GoodChip } from './Goods'
import { TEND, TEND_FONT } from './theme'

const PLACE: Record<string, string> = { pond: 'Pond', river: 'River', lake: 'Lake', grotto: 'Grotto' }

const btn = (on = false, disabled = false) => ({
  appearance: 'none', minHeight: 44, minWidth: 44, padding: '0 12px', borderRadius: 10, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.5 : 1,
  fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 14, background: on ? TEND.mint : TEND.fieldRaised, color: on ? TEND.field : TEND.paper,
  border: `1.5px solid ${on ? TEND.mint : TEND.fieldEdge}`,
} as const)

export function Fish({ mode, work, rod, places, geodes, note, disabled, onTarget, onCatch, onGeode, onClose, inline = false, gridMax = 300 }: {
  /** At a Valley Road stop: in the page, no Close; `gridMax` caps the grid's width so it fits the board. */
  inline?: boolean
  gridMax?: number
  mode: 'fish' | 'geode'
  work: TendWork | null
  rod: 'base' | 'rod-1' | 'rod-2'
  places: FishLocation[]
  geodes: number
  note?: { text: string; bad?: boolean } | null
  disabled?: boolean
  onTarget: (loc: FishLocation, black: Die, white: Die, r: number, c: number) => void
  onCatch: (r: number, c: number) => void
  onGeode: (black: Die, white: Die, r: number, c: number) => void
  onClose: () => void
}) {
  const [loc, setLoc] = useState<FishLocation>(places[0] ?? 'pond')
  const [black, setBlack] = useState<Die | null>(null)
  const [white, setWhite] = useState<Die | null>(null)
  const fished = mode === 'fish' ? parseFish(work?.fish) : null
  const place = mode === 'geode' ? 'geode' : fished ? fished.loc : loc
  const grid = FISH_BY_ID[place]?.grid ?? []
  const centres = black && white && !fished ? centresFor(black, white) : []
  const area = fished ? catchArea(rod, fished.r, fished.c) : []
  const open = fished ? area.filter(([y, x]) => fished.caught[y * GRID + x] === '0' && grid[y][x]) : []
  const left = work?.left ?? 0
  const roll = () => { setBlack(rollDie(Math.random)); setWhite(rollDie(Math.random)) }
  const has = (list: Array<[number, number]>, r: number, c: number) => list.some(([y, x]) => y === r && x === c)

  function tap(r: number, c: number) {
    if (disabled) return
    if (fished) return onCatch(r, c)
    if (black && white && has(centres, r, c)) { if (mode === 'geode') onGeode(black, white, r, c); else onTarget(loc, black, white, r, c) }
  }
  const dieRow = (name: string, v: Die | null, set: (d: Die) => void) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 44, fontSize: 12, fontWeight: 800, color: TEND.paperTextSoft }}>{name}</span>
      {DIE_FACES.map((d) => <button key={d} type="button" aria-label={`${name} die ${d === 'T' ? 'T, wild' : d}`} aria-pressed={v === d} disabled={!!fished || disabled} onClick={() => set(d)} style={{ ...btn(v === d, !!fished), flex: 1, minWidth: 0 }}>{d}</button>)}
    </div>
  )

  return (
    <div style={{ ...(inline ? { position: 'relative', flex: 1, minHeight: 0 } : { position: 'absolute', inset: 0, zIndex: 5 }), background: TEND.field, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, padding: 10, overflowY: 'auto' }} aria-label={mode === 'geode' ? 'Geode' : 'Fishing'}>
      {!inline && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1, fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 20 }}>{mode === 'geode' ? `Geode${geodes > 1 ? ` (${geodes} in hand)` : ''}` : `Fishing · ${left} action${left === 1 ? '' : 's'} left`}</span>
        <button type="button" onClick={onClose} style={btn()}>Close</button>
      </div>}
      {mode === 'fish' && !fished && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {places.map((p) => <button key={p} type="button" aria-pressed={loc === p} onClick={() => setLoc(p)} style={btn(loc === p)}>{PLACE[p]}</button>)}
        </div>
      )}
      {mode === 'fish' && fished && <div style={{ ...{ fontSize: 12, fontWeight: 800 }, color: TEND.mint }}>{PLACE[fished.loc]} · {rod === 'base' ? 'one square' : rod === 'rod-1' ? 'plus-shaped catch' : '3×3 catch'} · tap a square for 1 action</div>}
      {mode === 'geode' && geodes === 0 && <div style={{ fontSize: 13, fontWeight: 700, color: TEND.paperTextSoft }}>No geode in hand.</div>}
      {!fished && (
        <>
          {dieRow('Black', black, setBlack)}
          {dieRow('White', white, setWhite)}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" disabled={disabled} onClick={roll} style={btn()}>Roll for me</button>
            <span style={{ flex: 1, fontSize: 12, fontWeight: 600, color: TEND.paperTextSoft, lineHeight: 1.3 }}>
              Black picks the row, white the column; T is wild and may pick any. Once per {mode === 'geode' ? 'geode' : 'fish task'}.
            </span>
          </div>
        </>
      )}
      {!inline && <div style={{ minHeight: 18, fontSize: 13, fontWeight: 700, color: note?.bad ? TEND.warn : TEND.mint }} role="status" aria-live="polite">
        {note?.text ?? (!fished && black && white ? 'Tap a dashed square.' : '')}
      </div>}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${GRID}, 1fr)`, gap: 4, alignContent: 'start', width: '100%', maxWidth: gridMax, alignSelf: 'center' }}>
        {grid.map((row, r) => row.map((g, c) => {
          const pickable = has(centres, r, c)
          const inArea = fished ? has(area, r, c) : false
          const catchableNow = inArea && has(open, r, c)
          const caught = fished ? fished.caught[r * GRID + c] === '1' : false
          const ok = !disabled && (fished ? catchableNow && left >= 1 : (mode === 'geode' ? pickable && geodes > 0 : pickable))
          return (
            <button key={`${r}-${c}`} type="button" disabled={!ok} aria-label={`Row ${r + 1}, column ${c + 1}${g ? `, ${g}` : ', nothing'}${caught ? ', caught' : ''}`} onClick={() => tap(r, c)} style={{
              appearance: 'none', padding: 0, aspectRatio: '1', borderRadius: 8, display: 'grid', placeItems: 'center', cursor: ok ? 'pointer' : 'default',
              background: inArea ? TEND.paper : TEND.fieldRaised, opacity: fished && !inArea ? 0.4 : 1,
              border: `${pickable || catchableNow ? 2.5 : 1.5}px ${pickable ? 'dashed' : 'solid'} ${pickable || catchableNow ? TEND.mint : TEND.fieldEdge}`,
            }}>{g ? <GoodChip id={g} size={30} crossed={caught} /> : <span style={{ color: TEND.paperTextSoft, fontSize: 12 }}>–</span>}</button>
          )
        }))}
      </div>
    </div>
  )
}
