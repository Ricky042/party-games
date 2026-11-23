// Tend: the woods and mines overlay (the scratch-off card). A 7 x 7 grid; the Chop task digs the woods, the Mine task the
// mines. Top rows cost 1 action, bottom rows 2 (see tendScratch.ts). Presentational: FarmSheet calls `dig` and saves.
import { cellOf, generateScratchCard, canReveal, isRevealed, actionCost, SCRATCH_COLS, SCRATCH_CELLS, type ScratchArea, type ScratchCell } from '../../utils/tend/tendScratch'
import type { TendSheet, TendWork } from '../../types/tend'
import { TEND, TEND_FONT } from './theme'

const CELL: Record<ScratchCell, { t: string; name: string }> = {
  w: { t: 'Log', name: 'a log' }, s: { t: 'Stump', name: 'a stump' }, f: { t: 'Fossil', name: 'a fossil' }, b: { t: 'Bone', name: 'a bone' },
  j: { t: 'Jar', name: 'a jar of sap' }, o: { t: 'Geode', name: 'a geode' }, r: { t: 'Rock', name: 'a teal rock' }, n: { t: 'Ore', name: 'an orange ore' },
  p: { t: 'Crystal', name: 'a blue crystal' }, g: { t: 'Gem', name: 'a blue gem' }, e: { t: 'Shell', name: 'an orange shell' }, a: { t: 'Rainbow', name: 'a rainbow rock' },
  '1': { t: '+1', name: '+1 action' }, '2': { t: '+2', name: '+2 actions' },
}

export function Dig({ sheet, area, work, onReveal, onClose, disabled, note, inline = false, gridMax }: {
  sheet: TendSheet; area: ScratchArea; work: TendWork | null; onReveal: (r: number, c: number) => void; onClose: () => void; disabled?: boolean; note?: { text: string; bad?: boolean } | null
  /** At a Valley Road stop: in the page, no Close; `gridMax` caps the grid's width so it fits the board. */
  inline?: boolean; gridMax?: number
}) {
  const card = generateScratchCard(sheet.scratch.seed)[area]
  const task = area === 'woods' ? 'Chop' : 'Mine'
  const running = !!work && work.task === (area === 'woods' ? 'chop' : 'mine')
  const left = running ? work!.left : 0
  return (
    <div style={{ ...(inline ? { position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto' } : { position: 'absolute', inset: 0, zIndex: 5 }), background: TEND.field, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }} aria-label={area === 'woods' ? 'The woods' : 'The mines'}>
      {!inline && <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1, fontFamily: TEND_FONT.display, fontWeight: 700, fontSize: 20 }}>{area === 'woods' ? 'The woods' : 'The mines'}</span>
        {!inline && <button type="button" onClick={onClose} style={{ appearance: 'none', minHeight: 44, padding: '0 14px', borderRadius: 10, border: `1.5px solid ${TEND.fieldEdge}`, background: TEND.fieldRaised, color: TEND.paper, fontWeight: 800, cursor: 'pointer' }}>Close</button>}
      </div>}
      <div style={{ fontSize: 12, fontWeight: 600, color: TEND.paperTextSoft, lineHeight: 1.3 }}>
        {running ? `${task} task · ${left} action${left === 1 ? '' : 's'} left.` : `Start a ${task} task to dig.`} Start in the top row or beside a dug square. Top rows cost 1 action, the lower rows 2. Reaching the bottom row opens {area === 'woods' ? 'the Lake' : 'the Grotto'}.
      </div>
      {!inline && <div style={{ minHeight: 18, fontSize: 13, fontWeight: 700, color: note?.bad ? TEND.warn : TEND.mint }} role="status" aria-live="polite">{note?.text ?? ''}</div>}
      <div style={{ flex: inline ? 'none' : 1, minHeight: 0, display: 'grid', gridTemplateColumns: `repeat(${SCRATCH_COLS}, 1fr)`, gap: 3, alignContent: 'start', ...(gridMax ? { width: '100%', maxWidth: gridMax, alignSelf: 'center' } : {}) }}>
        {Array.from({ length: SCRATCH_CELLS }, (_v, i) => {
          const r = Math.floor(i / SCRATCH_COLS), c = i % SCRATCH_COLS
          const done = isRevealed(sheet, area, r, c)
          const open = !done && canReveal(sheet, area, r, c)
          const ok = open && running && !disabled && left >= actionCost(r)
          const cell = cellOf(card[r][c]).cell
          return (
            <button key={i} type="button" disabled={!ok} aria-label={done ? `Row ${r + 1}, ${CELL[cell].name}` : `Row ${r + 1}, column ${c + 1}, ${open ? `dig for ${actionCost(r)} action${actionCost(r) === 1 ? '' : 's'}` : 'covered'}`} onClick={() => onReveal(r, c)} style={{
              appearance: 'none', padding: 0, aspectRatio: '1', minHeight: inline ? 0 : 36, borderRadius: 6, display: 'grid', placeItems: 'center', cursor: ok ? 'pointer' : 'default',
              fontFamily: TEND_FONT.ui, fontWeight: 800, fontSize: 11, lineHeight: 1,
              background: done ? TEND.paper : open ? TEND.fieldRaised : '#27402F',
              color: done ? TEND.ink : TEND.paperTextSoft,
              border: `${open ? 2 : 1.5}px ${open ? 'dashed' : 'solid'} ${open ? TEND.mint : done ? TEND.paperRule : TEND.fieldEdge}`,
              opacity: !done && !open ? 0.75 : 1,
            }}>{done ? CELL[cell].t : open ? (actionCost(r) === 2 ? '2' : '1') : ''}</button>
          )
        })}
      </div>
    </div>
  )
}
