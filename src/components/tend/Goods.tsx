// Tend: a good drawn as a small chip. The printed icons are not in the app, so a good is its family colour and the first
// letters of its name; the full name is always on the chip's label. 'coin' is a gold disc.
import { TEND_ITEM_BY_ID } from '../../data/tend/items'
import { TEND, TEND_FONT } from './theme'

export const FAMILY_COLOR: Record<string, string> = {
  farm: '#3E8F4F', mining: '#5C7C9C', fish: '#2E9AA6', social: '#B5557A', badge: '#7D5BB0', wood: '#8B6A3E',
}

export function goodName(id: string): string {
  if (id === 'coin') return 'Coin'
  if (id === 'geode') return 'Geode'
  if (id === 'wild') return 'Any good'
  if (id.startsWith('x:')) return 'Cross out a good'
  return TEND_ITEM_BY_ID[id]?.name ?? id
}

const initials = (id: string) => {
  const words = goodName(id).replace(/-/g, ' ').split(/\s+/)
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2)).toUpperCase()
}

export function GoodChip({ id, size = 26, crossed = false }: { id: string; size?: number; crossed?: boolean }) {
  const coin = id === 'coin'
  const fam = TEND_ITEM_BY_ID[id]?.family ?? (id === 'geode' ? 'mining' : 'farm')
  const bg = coin ? '#E2B93B' : id === 'wild' ? TEND.ink : FAMILY_COLOR[fam] ?? TEND.leaf
  return (
    <span aria-label={goodName(id)} style={{
      position: 'relative', flex: 'none', display: 'inline-grid', placeItems: 'center', width: size, height: size, boxSizing: 'border-box',
      borderRadius: coin ? '50%' : Math.round(size * 0.24), background: bg, color: coin ? '#4A3A07' : '#fff',
      border: coin ? '1.5px solid #B58F1E' : `1.5px solid rgba(0,0,0,.22)`, fontFamily: TEND_FONT.ui, fontWeight: 800,
      fontSize: Math.round(size * (coin ? 0.5 : 0.4)), lineHeight: 1, letterSpacing: '-.02em', opacity: crossed ? 0.35 : 1,
    }}>
      {coin ? '¢' : id === 'wild' ? '?' : initials(id)}
      {crossed && (
        <svg aria-hidden viewBox="0 0 10 10" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <path d="M1 1L9 9M9 1L1 9" stroke={TEND.ink} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      )}
    </span>
  )
}
