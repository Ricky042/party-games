// The Table tab: the whole Age's tree as mockup minis (`miniCard`), the prompt line, and the front row of accessible
// cards, large. The hooks the motion measures (`data-tile`, `data-front`) and the classes it plays are the old table's.
import { memo, useId, useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Age, Card } from '../../../types/duel'
import type { SlotView } from '../view'
import type { Rect } from '../Pieces'
import { frontRowRects } from '../Pieces'
import { AGE_SHAPES, structureLayout } from '../shapes'
import { FrontCard } from '../Faces'
import { LABEL_FONT } from '../glyphs'
import { TYPE } from '../skin'
import { seed, miniCard, CT } from './gen/kit.js'
import { effectRows } from './effectRows'
import { frontOrder, treeShift } from './plan'
import type { TablePlan } from '../Play'

const GAP = 2
const COLOUR: Record<string, string> = { purple: 'purple' }

/** One tile of the tree: the mockup's mini (a colour card with what it does in the strip that stays showing, a gold rim
 *  when you can take it, a grey back when face down). Marks: `lifted` (its card is in your hand) and `reveal` (taking
 *  the lifted card would turn it over). */
export const MiniTile = memo(function MiniTile({ card, state, w, h, band, mark, className }: {
  card?: Card; state: 'open' | 'up' | 'down'; w: number; h: number; band: number; mark?: 'lifted' | 'reveal'; className?: string
}) {
  const prefix = 'm' + useId().replace(/[^A-Za-z0-9]/g, '')
  const html = useMemo(() => {
    seed(prefix)
    const c = card && state !== 'down'
      ? { t: COLOUR[card.colour] ?? card.colour, fx: ['coin', ''], rows: effectRows(card), free: state === 'open' }
      : { t: 'grey', fx: ['coin', ''], rows: [['wonder']], down: true }
    return miniCard(CT, c, 0, 0, w, h, band) as string
  }, [card, state, w, h, band, prefix])
  return (
    <span aria-hidden className={className} style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, display: 'block' }}>
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ display: 'block', overflow: 'visible' }} dangerouslySetInnerHTML={{ __html: html }} />
      {mark === 'lifted' && <span style={{ position: 'absolute', inset: -1, borderRadius: 6, boxShadow: '0 0 0 2px #ffbe5c, 0 0 10px #ffbe5c' }} />}
      {mark === 'reveal' && <span style={{ position: 'absolute', inset: -2, borderRadius: 7, border: '1.5px dashed #ffd58a' }} />}
    </span>
  )
})

/** The whole structure as tiles. Face-up cards you can't take pop out to read when tapped; ones you can take lift. */
export function NileTree({ age, slots, plan, lifted, reveal = [], slotClass, onPick, out, holdDown = [] }: {
  age: Age; slots: SlotView[]; plan: NonNullable<TablePlan['mini']>
  lifted?: number; reveal?: number[]
  slotClass?: (i: number) => string | undefined
  onPick?: (i: number) => void
  out?: number
  /** tiles drawn face down until released (the deal's flip) */
  holdDown?: number[]
}) {
  const L = structureLayout(age, plan.w, plan.h, GAP, plan.band)
  const shape = AGE_SHAPES[age]
  const shift = treeShift(age, plan.w, plan.h, GAP, plan.band, slots.map(s => s.taken))
  return (
    <div role="group" className="pg-7w-treeshift" aria-label={`The structure: ${slots.filter(s => !s.taken).length} cards left, ${slots.filter(s => s.accessible).length} you can take`}
      style={{ position: 'relative', width: L.width, height: L.height, flex: 'none', left: shift }}>
      {slots.map((s, i) => {
        if (s.taken) return null
        const at = L.slots[i]
        const state = holdDown.includes(i) ? 'down' : s.accessible ? 'open' : s.faceUp ? 'up' : 'down'
        const open = !!onPick && s.faceUp && !!s.card
        return (
          <span key={i} data-tile={i} data-sfx={open ? 'none' : undefined} role={open ? 'button' : undefined} aria-label={open ? `${s.card!.name}. Read it` : undefined}
            onClick={open ? () => onPick!(i) : undefined}
            style={{ position: 'absolute', left: at.left, top: at.top, width: plan.w, height: plan.h, zIndex: shape[i].row + 1, cursor: open ? 'pointer' : undefined, touchAction: 'manipulation', visibility: out === i ? 'hidden' : undefined }}>
            <MiniTile card={s.card} state={lifted === i ? 'up' : state} w={plan.w} h={plan.h} band={plan.band}
              mark={lifted === i ? 'lifted' : reveal.includes(i) ? 'reveal' : undefined} className={slotClass?.(i)} />
          </span>
        )
      })}
    </div>
  )
}

/** The table's face: the tree, the prompt, the front row. All positioned from the plan's rects. */
export function TableTab({ P, age, slots, yourTurn, lifted, reveal, liftClosing, treeOut, onTree, onSlot, hidden, holdDown, mapClass, frontClass, frontStyle }: {
  P: TablePlan; age: Age; slots: SlotView[]; yourTurn: boolean
  /** kept for old callers; the prompt row is gone (the header says whose move it is) */
  prompt?: ReactNode
  /** draw nothing of the tree or the front row while true */
  hidden?: boolean
  /** tiles drawn face down until released (their front cards wait too) */
  holdDown?: number[]
  lifted?: number; reveal?: number[]; liftClosing?: boolean; treeOut?: number
  onTree?: (i: number) => void; onSlot?: (i: number) => void
  mapClass?: (i: number) => string | undefined; frontClass?: (i: number) => string | undefined; frontStyle?: (i: number) => CSSProperties | undefined
}) {
  const at = (r: Rect, extra: CSSProperties = {}): CSSProperties => ({ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, ...extra })
  if (hidden) return null
  const open = frontOrder(age, slots.filter(s => s.accessible && !s.taken && !holdDown?.includes(slots.indexOf(s))))
  const R = frontRowRects(open.length, P.row.w, P.row.h)
  return (
    <>
      <div style={at(P.map, { display: 'flex', justifyContent: 'center', alignItems: 'flex-start' })}>
        <NileTree age={age} slots={slots} plan={P.mini!} lifted={liftClosing ? undefined : lifted} reveal={liftClosing ? undefined : reveal}
          holdDown={holdDown} slotClass={mapClass} onPick={onTree} out={treeOut !== undefined && slots[treeOut]?.accessible ? undefined : treeOut} />
      </div>
      <div style={at(P.row)} role="group" aria-label="The cards you can take">
        {open.map((s, k) => {
          const r = R.rects[k]
          if (!s.card) return null
          const hidden = s.index === lifted || s.index === treeOut
          return (
            <div key={s.index} data-front={s.index} style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, visibility: hidden ? 'hidden' : undefined, ...frontStyle?.(s.index) }}>
              <FrontCard sfx="none" card={s.card} cost={s.cost} width={r.w} onClick={onSlot && yourTurn ? () => onSlot(s.index) : undefined} dim={!yourTurn} className={frontClass?.(s.index)} cover={s.cover} />
            </div>
          )
        })}
        {!open.length && !holdDown?.length && <div style={{ ...LABEL_FONT, fontSize: TYPE.body, color: 'var(--ink2)', textAlign: 'center', paddingTop: 40 }}>The Age is over.</div>}
      </div>
    </>
  )
}
