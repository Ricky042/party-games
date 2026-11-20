// A card's face as the Nile Sunset v2 mockup draws it: the card's scene, the colour strip with what it does in glyphs,
// the price as a corner badge, the chain mark in the top-right circle. The drawing is the mockup's own (gen/kit.js,
// built by tools/duel-nile/kit.mjs); only the facts come from the real card and the price from the real game.
import { memo, useId } from 'react'
import type { CSSProperties } from 'react'
import type { Card } from '../../../types/duel'
import type { CostView } from '../view'
import { CHAINS } from '../art'
import { artFree, seed, CT, CHAINP } from './gen/kit.js'
import { effectRows, choiceOf } from './effectRows'
import { useNileArt } from './useNileArt'

for (const [k, v] of Object.entries(CHAINS)) CHAINP[k] = v.d

export const NILE_RATIO = 1.57
const PAL = ['dawn', 'dusk', 'night', 'night']
const COLOUR: Record<string, string> = { purple: 'purple' }

export interface FaceInfo { w: number; h: number; b: string; p: string }

/** The face's two SVG layers (the card, then what sits over its edge), drawn at `logical` units wide. */
export function drawFace(card: Card, cost: CostView | undefined, logical: number, art: string | undefined, prefix: string, cover?: number): FaceInfo {
  seed(prefix)
  const h = Math.round(logical * NILE_RATIO)
  const choice = choiceOf(card)
  const chainFrom = cost ? (cost.kind === 'chain' ? cost.chain : undefined) : card.chainFrom
  const coins = cost ? (cost.kind === 'chain' ? 0 : cost.coins) : (card.cost.coins ?? 0)
  const c = {
    n: card.name, t: COLOUR[card.colour] ?? card.colour, fx: ['coin', ''], p: coins, age: card.age, pal: PAL[card.age - 1],
    rows: effectRows(card), art, chainFrom, chainTo: card.chainTo, ...(choice ? { res: choice, fx: ['hybrid', ''] } : {}), ...(cover ? { reveals: cover } : {}),
  }
  const { b, p } = artFree(CT, c, 0, 0, logical, h)
  return { w: logical, h, b, p }
}

export const CardFace = memo(function CardFace({ card, cost, width, cover, logical = 120, className, style }: {
  card: Card; cost?: CostView; width: number; cover?: number; logical?: number; className?: string; style?: CSSProperties
}) {
  const prefix = 'n' + useId().replace(/[^A-Za-z0-9]/g, '')
  const art = useNileArt()
  const f = drawFace(card, cost, logical, art?.[card.id], prefix, cover)
  return (
    <svg aria-hidden className={className} width={width} height={Math.round(width * NILE_RATIO)} viewBox={`0 0 ${f.w} ${f.h}`} style={{ display: 'block', overflow: 'visible', ...style }}>
      <g dangerouslySetInnerHTML={{ __html: f.b }} />
      <g dangerouslySetInnerHTML={{ __html: f.p }} />
    </svg>
  )
})
