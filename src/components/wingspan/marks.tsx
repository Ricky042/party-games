// Wingspan Pocket's own marks, drawn here (no borrowed icons): five item sprites, any-item, egg.
// Each item is pixel art with its own SHAPE as well as a colour, so none is told by colour alone.
import type { ReactNode } from 'react'
import type { WingspanFood } from '../../data/wingspanCards'
import { WS, WS_FOOD } from './theme'
import { getLook } from './looks'

type FoodKey = WingspanFood | 'any'

// A mask per item: '#' body, 'h' shine, 's' stem, 'e' eye. The dark outline is worked out round the mask.
const PIX: Record<FoodKey, string[]> = {
  invertebrate: ['....####....', '..########..', '.##h#######.', '############', '############', '############', '############', '############', '.##########.', '..########..', '....####....'],   // Honey: comb
  seed: ['.......ss...', '......ss....', '...######...', '..########..', '.###h#######', '.##h########', '.###########', '.###########', '..#########.', '...#######..', '.....###....'],              // Apricorn: nut
  fish: ['...#####....', '..#######..#', '.##e#####.##', '############', '.##########.', '..#######.##', '...#####..#.'],                                                                                                     // Lure: fish
  fruit: ['......s.....', '.....s.s....', '....s...s...', '.####..####.', '####h#.#h###', '############', '############', '.##########.', '..########..', '...######...'],                  // Berry: pair
  rodent: ['....####....', '#..######..#', '##.#h####.##', '############', '############', '##.######.##', '#..######..#', '....####....'],                                                                                   // Rare Candy: wrapped sweet
  any: ['.....##.....', '....####....', '....####....', '..########..', '############', '############', '..########..', '....####....', '....####....', '.....##.....'],                                       // any item: star
}

export function FoodMark({ food, size = 14 }: { food: FoodKey; size?: number }) {
  const c = WS_FOOD[food].color
  const rows = PIX[food] ?? PIX.any
  const W = 12
  const oy = 1 + Math.floor((12 - rows.length) / 2)
  const on = (x: number, y: number) => { const ch = rows[y]?.[x]; return !!ch && ch !== '.' }
  const fills: ReactNode[] = []
  const lines: ReactNode[] = []
  for (let y = -1; y <= rows.length; y++) {
    for (let x = -1; x <= W; x++) {
      if (on(x, y)) {
        const ch = rows[y][x]
        const col = ch === 's' ? '#7A4A1E' : ch === 'e' ? WS.outline : ch === 'h' ? '#FFFFFF' : c
        fills.push(<rect key={`f${x},${y}`} x={x + 1} y={y + oy} width="1" height="1" fill={col} />)
      } else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) {
        lines.push(<rect key={`o${x},${y}`} x={x + 1} y={y + oy} width="1" height="1" fill={WS.outline} />)
      }
    }
  }
  return <svg width={size} height={size} viewBox="0 0 14 14" aria-label={WS_FOOD[food].name} role="img" shapeRendering="crispEdges" style={{ display: 'block', flex: 'none' }}>{lines}{fills}</svg>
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
