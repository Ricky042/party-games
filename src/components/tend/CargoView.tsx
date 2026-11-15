// Tend's cargo manifest: 8 rows by 12 columns in three stalls. Pick a good (from the tray, or "Place a good"), tap a
// box to see where it fits, Rotate to cycle the legal turns that cover that box, then Place. Presentational: the
// FarmSheet owns the sheet, the tray and undo, and hands the chosen squares back through onPlace. The placing logic is
// useCargoPlacing, shared with the Valley Road DepotBoard.
import { useMemo, useState } from 'react'
import { MANIFEST_ROW_TASKS, MANIFEST_STALLS } from '../../data/tend/sheets'
import { TEND_ITEM_BY_ID } from '../../data/tend/items'
import type { TendSheet } from '../../types/tend'
import { MANIFEST_COLS, MANIFEST_ROWS, legalPlacements, placementProblem, type Cell } from '../../utils/tend/tendShapes'
import { badgePoints, decodeManifest, placedGoods, stallScores } from '../../utils/tend/tendSheet'
import { FAMILY_COLOR, GoodChip, goodName } from './Goods'
import { HAND_VARIATION, TEND, TEND_FONT } from './theme'

export interface CargoPlace { itemId: string; /** index in the tray, or -1 for a good placed without one */ from: number }

const TASK_LETTER = { tend: 'T', fish: 'F', chop: 'C', mine: 'M' } as const
const GUT = 1.25 // the left gutter that shows each row's free task

/**
 * The placing logic both looks share (the ledger's CargoView, the Valley Road DepotBoard): the legal placements of the
 * good being placed, the box tapped (`anchor`), the turns that cover it and which one is shown (Rotate steps `idx`).
 */
export function useCargoPlacing({ sheet, place, disabled, say }: { sheet: TendSheet; place: CargoPlace | null; disabled?: boolean; say: (text: string, bad?: boolean) => void }) {
  const manifest = useMemo(() => decodeManifest(sheet.manifest), [sheet.manifest])
  const item = place ? TEND_ITEM_BY_ID[place.itemId] : null
  const legal = useMemo(() => (item?.shape && item.family !== 'wood' ? legalPlacements(manifest, item.shape, item.family) : []), [manifest, item])
  const [anchor, setAnchor] = useState<Cell | null>(null)
  const [idx, setIdx] = useState(0)
  const candidates = useMemo(() => (anchor ? legal.filter((p) => p.some(([r, c]) => r === anchor[0] && c === anchor[1])) : []), [legal, anchor])
  const chosen = candidates.length ? candidates[idx % candidates.length] : null
  const hint = useMemo(() => {
    const s = new Set<string>()
    for (const p of legal) for (const [r, c] of p) s.add(`${r},${c}`)
    return s
  }, [legal])
  const preview = new Set((chosen ?? []).map(([r, c]) => `${r},${c}`))

  // which placed piece each box belongs to, to draw the piece outlines
  const pieceOf = useMemo(() => {
    const m = new Map<string, number>()
    placedGoods(sheet).forEach((g, i) => g.cells.forEach(([r, c]) => m.set(`${r},${c}`, i)))
    return m
  }, [sheet])

  function tap(r: number, c: number) {
    if (disabled) return
    if (!place || !item) return say('Choose a good first: tap one In hand, or Place a good.', true)
    const cand = legal.filter((p) => p.some(([pr, pc]) => pr === r && pc === c))
    if (!cand.length) {
      const why = manifest[r][c] !== '' ? 'that box is filled' : item.family === 'wood' ? 'wood isn’t placed' : placementProblem(manifest, [[r, c]], item.family)
      return say(`Doesn’t fit there: ${why ?? 'no turn of it covers that box'}.`, true)
    }
    setAnchor([r, c]); setIdx(0); say(`${cand.length} way${cand.length === 1 ? '' : 's'} to fit here${cand.length > 1 ? '. Rotate to cycle.' : '.'}`)
  }
  const reset = () => { setAnchor(null); setIdx(0) }
  return { manifest, item, legal, anchor, idx, setIdx, candidates, chosen, hint, preview, pieceOf, tap, reset }
}

export function CargoView({ sheet, place, disabled, onPlace, onCancel, onPick, say }: {
  sheet: TendSheet
  place: CargoPlace | null
  disabled?: boolean
  onPlace: (cells: Cell[]) => void
  onCancel: () => void
  onPick: () => void
  say: (text: string, bad?: boolean) => void
}) {
  const { manifest, item, idx, setIdx, candidates, chosen, hint, preview, pieceOf, tap, reset } = useCargoPlacing({ sheet, place, disabled, say })
  const stalls = stallScores(sheet)
  const edges: JSX.Element[] = []
  const cells: JSX.Element[] = []
  for (let r = 0; r < MANIFEST_ROWS; r++) {
    for (let c = 0; c < MANIFEST_COLS; c++) {
      const fam = manifest[r][c]
      const k = `${r},${c}`
      cells.push(<rect key={k} x={GUT + c} y={r} width={1} height={1} fill={fam ? FAMILY_COLOR[fam] : TEND.paper} stroke={TEND.paperRule} strokeWidth={0.04} />)
      const p = pieceOf.get(k)
      if (p !== undefined) {
        const dif = (rr: number, cc: number) => pieceOf.get(`${rr},${cc}`) !== p
        const x = GUT + c, y = r, e: string[] = []
        if (dif(r - 1, c)) e.push(`M${x} ${y}h1`)
        if (dif(r + 1, c)) e.push(`M${x} ${y + 1}h1`)
        if (dif(r, c - 1)) e.push(`M${x} ${y}v1`)
        if (dif(r, c + 1)) e.push(`M${x + 1} ${y}v1`)
        if (e.length) edges.push(<path key={`e${k}`} d={e.join('')} stroke={TEND.ink} strokeWidth={0.11} strokeLinecap="square" fill="none" pointerEvents="none" />)
      }
    }
  }
  const paid = sheet.rowsPaid
  const stallLine = MANIFEST_STALLS.map((s) => GUT + s.cols[0])

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ flex: 1, minHeight: 0, position: 'relative', borderRadius: 12, background: TEND.fieldRaised, border: `1.5px solid ${TEND.fieldEdge}` }}>
        <svg viewBox={`-0.1 -0.1 ${GUT + MANIFEST_COLS + 0.2} ${MANIFEST_ROWS + 1.5}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Cargo manifest"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: 'manipulation' }}>
          {Array.from({ length: MANIFEST_ROWS }, (_, r) => (
            <g key={`t${r}`}>
              <rect x={0.1} y={r + 0.12} width={GUT - 0.3} height={0.76} rx={0.14} fill={paid[r] === '1' ? TEND.mintDim : TEND.paperShade} stroke={TEND.paperRule} strokeWidth={0.04} />
              <text x={0.1 + (GUT - 0.3) / 2} y={r + 0.52} textAnchor="middle" dominantBaseline="central" fontSize={0.5} fontWeight={800} fill={paid[r] === '1' ? TEND.paper : TEND.ink}
                style={{ fontFamily: TEND_FONT.ui }}>{paid[r] === '1' ? '✓' : TASK_LETTER[MANIFEST_ROW_TASKS[r]]}</text>
            </g>
          ))}
          {cells}
          {[...hint].map((k) => { const [r, c] = k.split(',').map(Number); return <rect key={`h${k}`} x={GUT + c + 0.08} y={r + 0.08} width={0.84} height={0.84} rx={0.1} fill="rgba(46,166,120,.14)" stroke="#1F8F6B" strokeWidth={0.05} strokeDasharray="0.14 0.1" pointerEvents="none" /> })}
          {edges}
          {[...preview].map((k) => { const [r, c] = k.split(',').map(Number); return <rect key={`p${k}`} x={GUT + c + 0.04} y={r + 0.04} width={0.92} height={0.92} rx={0.12} fill={item ? FAMILY_COLOR[item.family] : TEND.mint} fillOpacity={0.8} stroke={TEND.you} strokeWidth={0.12} pointerEvents="none" /> })}
          {stallLine.slice(1).map((x, i) => <path key={`s${i}`} d={`M${x} -0.05V${MANIFEST_ROWS + 0.05}`} stroke={TEND.ink} strokeWidth={0.08} />)}
          {MANIFEST_STALLS.map((s, i) => (
            <g key={`l${i}`}>
              <text x={GUT + s.cols[0] + 2} y={MANIFEST_ROWS + 0.5} textAnchor="middle" fontSize={0.5} fontWeight={800} fill={TEND.paperTextSoft} style={{ fontFamily: TEND_FONT.ui, letterSpacing: '.04em' }}>{s.family.toUpperCase()} ×{s.value}</text>
              <text x={GUT + s.cols[0] + 2} y={MANIFEST_ROWS + 1.15} textAnchor="middle" fontSize={0.7} fontWeight={800} fill={TEND.mint} style={{ fontFamily: TEND_FONT.hand, fontVariationSettings: HAND_VARIATION }}>{stalls[i]}</text>
            </g>
          ))}
          {Array.from({ length: MANIFEST_ROWS * MANIFEST_COLS }, (_, i) => {
            const r = Math.floor(i / MANIFEST_COLS), c = i % MANIFEST_COLS
            return <rect key={`x${i}`} x={GUT + c} y={r} width={1} height={1} fill="transparent" style={{ cursor: 'pointer' }} onClick={() => tap(r, c)} />
          })}
        </svg>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        {place && item ? (
          <>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: 13 }}><GoodChip id={place.itemId} size={28} />{goodName(place.itemId)}</span>
            <button type="button" disabled={candidates.length < 2} onClick={() => setIdx(idx + 1)} style={btn(false, candidates.length < 2)}>Rotate ↻</button>
            <button type="button" disabled={!chosen || disabled} onClick={() => { onPlace(chosen!); reset() }} style={btn(true, !chosen || !!disabled)}>Place</button>
            <button type="button" onClick={() => { reset(); onCancel() }} style={btn(false, false)}>Cancel</button>
          </>
        ) : (
          <>
            <button type="button" disabled={disabled} onClick={onPick} style={btn(true, !!disabled)}>Place a good…</button>
            <span style={{ fontSize: 12, fontWeight: 700, color: TEND.paperTextSoft }}>Stalls {stalls.reduce((a, b) => a + b, 0)} · Badges {badgePoints(sheet)}</span>
          </>
        )}
      </div>
    </div>
  )
}

const btn = (on: boolean, off: boolean) => ({
  appearance: 'none', minHeight: 44, minWidth: 44, padding: '0 14px', borderRadius: 10, cursor: off ? 'default' : 'pointer', opacity: off ? 0.4 : 1,
  fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 13, background: on ? TEND.mint : TEND.fieldRaised, color: on ? TEND.field : TEND.paperText,
  border: `1.5px solid ${on ? TEND.mint : TEND.fieldEdge}`,
} as const)
