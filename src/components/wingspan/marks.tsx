// Wingspan Pocket's own marks, drawn here (no borrowed icons): five item shapes, any-item, egg, points, height.
// Each food has its own SHAPE as well as a colour, so none is told by colour alone.
import type { WingspanFood } from '../../data/wingspanCards'
import { WS, WS_FOOD } from './theme'
import { getLook } from './looks'

type FoodKey = WingspanFood | 'any'

export function FoodMark({ food, size = 14 }: { food: FoodKey; size?: number }) {
  const c = WS_FOOD[food].color
  const stroke = { stroke: WS.outline, strokeWidth: getLook().s.markStroke, strokeLinejoin: 'round' as const }
  let shape
  switch (food) {
    case 'invertebrate': // Honey: a hexagon of comb
      shape = <><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill={c} {...stroke} /><polygon points="12,8 16,10.5 16,14.5 12,17 8,14.5 8,10.5" fill="none" stroke={WS.outline} strokeWidth={getLook().s.markStroke * 0.93} /></>
      break
    case 'seed': // Apricorn: a round nut with a stem
      shape = <><circle cx="12" cy="14" r="8" fill={c} {...stroke} /><path d="M12 6 Q12 2 16 2" fill="none" stroke={WS.outline} strokeWidth={getLook().s.markStroke * 1.43} strokeLinecap="round" /></>
      break
    case 'fish': // Lure: a fish-shaped lure
      shape = <><path d="M2 12 Q9 3 17 8 L22 4 L22 20 L17 16 Q9 21 2 12 Z" fill={c} {...stroke} /><circle cx="7.5" cy="11" r="1.3" fill={WS.outline} /></>
      break
    case 'fruit': // Berry: two berries on a stem
      shape = <><circle cx="8" cy="15" r="5.5" fill={c} {...stroke} /><circle cx="16.5" cy="13.5" r="5" fill={c} {...stroke} /><path d="M8 9.5 Q10 3 15 3 M16.5 8.5 Q15 5 15 3" fill="none" stroke={WS.outline} strokeWidth={getLook().s.markStroke * 1.15} strokeLinecap="round" /></>
      break
    case 'rodent': // Rare Candy: a wrapped sweet
      shape = <><rect x="6" y="6" width="12" height="12" rx="5" fill={c} {...stroke} /><path d="M6 12 L1.5 8 L1.5 16 Z M18 12 L22.5 8 L22.5 16 Z" fill={c} {...stroke} /></>
      break
    default: // Any item: a four-point star
      shape = <path d="M12 1.5 L14.6 9.4 L22.5 12 L14.6 14.6 L12 22.5 L9.4 14.6 L1.5 12 L9.4 9.4 Z" fill={c} {...stroke} />
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-label={WS_FOOD[food].name} role="img" style={{ display: 'block', flex: 'none' }}>{shape}</svg>
}

export function EggMark({ size = 14, filled = true }: { size?: number; filled?: boolean }) {
  return (
    <svg width={size * 0.78} height={size} viewBox="0 0 18 24" aria-label="Egg" role="img" style={{ display: 'block', flex: 'none' }}>
      <path d="M9 1.5 C14.5 1.5 17 11 17 15.5 C17 20.2 13.4 22.5 9 22.5 C4.6 22.5 1 20.2 1 15.5 C1 11 3.5 1.5 9 1.5 Z"
        fill={filled ? WS.eggFill : 'none'} stroke={filled ? WS.outline : WS.inkDim} strokeWidth={getLook().s.markStroke} strokeDasharray={filled ? undefined : '2.4 2.2'} />
      {filled && (getLook().s.eggSpeck
        ? <>{[[6.5, 13], [11.5, 16.5], [9, 8], [5.5, 18], [12.5, 11.5]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="1.2" fill={getLook().s.eggSpeck![i % getLook().s.eggSpeck!.length]} />)}</>
        : <><circle cx="6.5" cy="13" r="1.3" fill="#E58FA3" /><circle cx="11.5" cy="16.5" r="1.3" fill="#8FC9E5" /></>)}
    </svg>
  )
}
