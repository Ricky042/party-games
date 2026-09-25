// Card-back patterns (HANDOFF_unified.md §3). Only for secret cards, the Create room deck
// preview and dead tokens: a card-back pattern always means "hidden".
import type { CardBackId } from './games'
import type { Lamp } from './tokens'
import { hexA } from './utils'

/** CSS `background` for a card back. `alpha` is the accent ink alpha (0.5 on cards, 0.35 on dead tokens). */
export function cardBackBackground(id: CardBackId, lamp: Lamp, alpha = 0.5): string {
  const A = hexA(lamp.accent, alpha)
  const D = lamp.deep
  switch (id) {
    case 'lattice':
      return `repeating-linear-gradient(45deg,${A} 0 1.5px,transparent 1.5px 13px),repeating-linear-gradient(-45deg,${A} 0 1.5px,transparent 1.5px 13px),${D}`
    case 'grid':
      return `radial-gradient(circle,transparent 4.5px,${A} 4.5px 6px,transparent 6.5px) 0 0/15px 13px,radial-gradient(circle,transparent 4.5px,${A} 4.5px 6px,transparent 6.5px) 7.5px 6.5px/15px 13px,${D}`
    case 'dots':
      return `radial-gradient(${A} 1.8px,transparent 2.3px) 0 0/9px 9px,radial-gradient(${A} 1.8px,transparent 2.3px) 4.5px 4.5px/9px 9px,${D}`
    case 'rays':
      return `repeating-conic-gradient(from 0deg at 50% 50%,${A} 0 5deg,transparent 5deg 15deg),${D}`
    case 'pinstripe':
      return `repeating-linear-gradient(90deg,${A} 0 1.2px,transparent 1.2px 7px),${D}`
    case 'chevron':
      return `linear-gradient(135deg,${A} 22%,transparent 22%) -9px 0/18px 18px,linear-gradient(225deg,${A} 22%,transparent 22%) -9px 0/18px 18px,linear-gradient(315deg,${A} 22%,transparent 22%) 0 0/18px 18px,linear-gradient(45deg,${A} 22%,transparent 22%) 0 0/18px 18px,${D}`
    case 'rings':
      return `repeating-radial-gradient(circle at 50% 50%,${A} 0 1.4px,transparent 1.4px 8px),${D}`
  }
}
