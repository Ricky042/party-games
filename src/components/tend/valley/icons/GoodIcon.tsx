// Tend "Valley Road": one drawn icon by id (a good, a token, a find, a task or tool mark, a UI mark). A good with no
// drawing yet falls back to a chip in its family colour with its initials (ink text on farm, mining and fish; cream on
// social, badge and wood). The ledger look keeps its own GoodChip (../../Goods.tsx).
import type { CSSProperties } from 'react'
import { TEND_ITEM_BY_ID } from '../../../../data/tend/items'
import { goodName } from '../../Goods'
import { FAMILY, VR, type Family } from '../palette'
import { GOOD_ART } from './goods'
import { UI_ART } from './ui'

/** The drawing's key for an id: a cross-out token ('x:<scope>') is one mark. */
export const artKey = (id: string) => (id.startsWith('x:') ? 'xtok' : id)
export const hasArt = (id: string) => artKey(id) in GOOD_ART || artKey(id) in UI_ART

const LIGHT_TEXT: Family[] = ['social', 'badge', 'wood']

/** Initials for the fallback chip: the first letters of the first and last words. */
export function initialsOf(name: string): string {
  const words = name.replace(/-/g, ' ').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2)).toUpperCase()
}

export function GoodIcon({ id, size = 24, label, shadow = false, style }: {
  id: string; size?: number
  /** spoken name; defaults to the good's name. Pass '' for a decorative icon. */
  label?: string
  /** a flat hard shadow under the shape (pieces on the farm board) */
  shadow?: boolean
  style?: CSSProperties
}) {
  const key = artKey(id)
  const art = GOOD_ART[key] ?? UI_ART[key]
  const name = label ?? goodName(id)
  const a11y = name ? { role: 'img', 'aria-label': name } : { 'aria-hidden': true as const }
  if (art) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" {...a11y} style={{ display: 'block', flex: 'none', overflow: 'visible', filter: shadow ? 'drop-shadow(2px 2px 0 rgba(70,30,90,.24))' : undefined, ...style }}>
        {art}
      </svg>
    )
  }
  return <FallbackChip id={id} size={size} label={name} style={style} />
}

/** The chip for a good with no drawing: its family colour and its initials. */
export function FallbackChip({ id, size = 24, label, style }: { id: string; size?: number; label?: string; style?: CSSProperties }) {
  const name = label ?? goodName(id)
  const a11y = name ? { role: 'img', 'aria-label': name } : { 'aria-hidden': true as const }
  const fam = (TEND_ITEM_BY_ID[id]?.family ?? 'farm') as Family
  return (
    <span {...a11y} style={{
      flex: 'none', display: 'inline-grid', placeItems: 'center', width: size, height: size, borderRadius: Math.round(size * 0.28),
      background: FAMILY[fam] ?? FAMILY.farm, color: LIGHT_TEXT.includes(fam) ? VR.cream : VR.ink,
      fontWeight: 800, fontSize: Math.max(9, Math.round(size * 0.4)), lineHeight: 1, letterSpacing: '-.02em', ...style,
    }}>{initialsOf(goodName(id))}</span>
  )
}
