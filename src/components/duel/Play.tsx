// 7 Wonders Duel: the table's shared types and geometry context. The table itself is nile/NileTable.tsx (its plan is
// nile/plan.ts); this file keeps what the motion and the panels read: the plan's shape (TablePlan), the context that
// hands it to what is drawn over the table (useTableGeo), the notch and home-indicator measurement, and the props.

import { createContext, useContext, useLayoutEffect, useState } from 'react'
import { viewH } from '../../design/simulate'
import type { CSSProperties, ReactNode } from 'react'
import type { Age, Card, ProgressToken, Wonder } from '../../types/duel'
import type { CitySummary, SlotView } from './view'
import type { Rect } from './Pieces'
import { planNileTable } from './nile/plan'
import type { WonderCoins } from './nile/CitiesTab'
import type { TradeList } from './nile/tradeList'

/** How much of the screen's top and bottom the notch and the home indicator take (px), inside the scene. */
export interface Inset { top: number; bottom: number }
const NO_INSET: Inset = { top: 0, bottom: 0 }

export interface TablePlan {
  W: number; H: number; short: boolean; inset: Inset
  bar: Rect; theirStatus: Rect; theirSkyline: Rect; horizon: number; front: Rect; map: Rect; prompt: Rect; row: Rect; yourSkyline: Rect; yourStatus: Rect
  /** the Nile table only: the tab bar, the space the tabs fill between the plates, and the tree's tile sizes */
  tabs?: Rect; content?: Rect; mini?: { w: number; h: number; band: number; width: number; height: number }
}

/** The table's geometry, for what's drawn over it (a lifted card, a card on its way out): the same plan, the same box. */
export const TableGeo = createContext<TablePlan>(planNileTable(375, 812))
export const useTableGeo = () => useContext(TableGeo)

/** The notch and the home indicator, measured where the scene actually sits (in solo test mode the strip above
 *  already clears the notch). */
export function useInset(el: HTMLElement | null, H: number): Inset {
  const [inset, setInset] = useState<Inset>(NO_INSET)
  useLayoutEffect(() => {
    if (!el) return
    const probe = document.createElement('div')
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-top:var(--pg-safe-top, env(safe-area-inset-top, 0px));padding-bottom:var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px))'
    document.body.appendChild(probe)
    const cs = getComputedStyle(probe)
    const safeTop = parseFloat(cs.paddingTop) || 0, safeBottom = parseFloat(cs.paddingBottom) || 0
    probe.remove()
    const rect = el.getBoundingClientRect()
    const next = { top: Math.max(0, Math.round(safeTop - rect.top)), bottom: Math.max(0, Math.round(rect.bottom - (viewH() - safeBottom))) }
    setInset(v => (v.top === next.top && v.bottom === next.bottom ? v : next))
  }, [el, H])
  return inset
}

export interface TableProps {
  age: Age
  code: string
  you: CitySummary; them: CitySummary
  yourCards: Card[]; theirCards: Card[]
  yourWonders: Wonder[]; theirWonders: Wonder[]
  slots: SlotView[]
  pawn: number; tokens: { at: number; coins: 2 | 5 }[]
  yourTurn: boolean
  /** the line above the front row ("Your turn: choose a card", "Ana is choosing") */
  prompt?: ReactNode
  /** the slot of the lifted card (its front-row card is hidden; its map slot is marked) and what taking it reveals */
  lifted?: number; reveal?: number[]
  camera?: 'table' | 'you' | 'them'
  /** the city views the camera moves to */
  yourCity?: ReactNode; theirCity?: ReactNode
  onSlot?: (i: number) => void; onCity?: (who: 'you' | 'them') => void; onMenu?: () => void
  /** tap a face-up card in the tree */
  onTree?: (i: number) => void
  /** the card being read from the tree: its place (the front row's, if it's there) stands empty */
  treeOut?: number
  /** a lifted card is going back: the tree's marks for it go first, or the dimming lifts off them */
  liftClosing?: boolean
  /** the progress tokens still in play, beside the tree, and tapping one */
  progress?: ProgressToken[]
  onToken?: (id: string) => void
  /** over the table (moments), and over everything (the lifted card, panels) */
  overlay?: ReactNode
  children?: ReactNode
  /** motion hooks */
  frontClass?: (slot: number) => string | undefined
  frontStyle?: (slot: number) => CSSProperties | undefined
  mapClass?: (slot: number) => string | undefined
  buildingClass?: (cardId: string) => string | undefined
  pawnClass?: string; pawnFrom?: number; tokenClass?: { at: number; className: string }
  youStatusClass?: string; themStatusClass?: string
  backdropClass?: string; prevAge?: Age
  worldClass?: string
  /** the Nile table: a sequence, a moment or an Age change is playing (shows the Table tab), the header's words, a Wonder tapped in a city, the tab to start on */
  playing?: boolean; moveLabel?: string; onWonder?: (id: string) => void; initialTab?: 'table' | 'war' | 'science' | 'cities' | 'cards'
  /** the War tab shows over the table (the sequence's pawn walk is playing), and the delays of the pawn's and the token's own motion inside it (ms after it shows) */
  warPeek?: boolean; pawnDelay?: number; tokenDelay?: number
  /** how long the War tab stays up (ms after it shows): it fades away over its last 220 ms. Omit to keep it up until `warPeek` goes false (a lost token's cinematic comes next). */
  warPeekMs?: number
  /** an Age's cards are held back (an Age's cinematic is coming or playing): the tree and the front row are not drawn */
  hidden?: boolean
  /** how many rows of the tree are still standing (the revealed cards grow as it shrinks); the screen passes it, omitted = the Age's full tree */
  treeRows?: number
  /** tiles of the tree held face down (they are about to turn over) */
  holdDown?: number[]
  /** what each Wonder costs its owner now, for the Cities tab (own city only; a missing id has no price line) */
  wonderCoins?: WonderCoins
  /** the Cards tab: what trading costs each city (`tradeList(state, playerId)`), and a card tapped there (the read view); tokens use `onToken`, Wonders `onWonder` */
  youTrade?: TradeList | null; themTrade?: TradeList | null; onReadCard?: (cardId: string) => void
  /** draw at a fixed size (the harness); otherwise the screen measures itself */
  size?: { w: number; h: number }
  /** drawn over the whole screen, edge to edge (a lifted card and its dimming, a card on its way out) */
  full?: ReactNode
}
