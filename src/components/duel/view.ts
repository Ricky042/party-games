// 7 Wonders Duel: what the presentational components are given (HANDOFF_SEVENWONDERS.md §10.2).
// The engine (Claude Code's) works these out from DuelState; the components only draw them. Nothing here knows a rule.

import type { Card, Resource, Science, Mythology, CardColour } from '../../types/duel'

/** A card's price for the player looking at it, right now (§3 of the brief: the first of the three things). */
export type CostKind =
  | 'free'    // no cost at all
  | 'chain'   // free through a chain symbol you own
  | 'own'     // payable from your own production (and any printed coins)
  | 'trade'   // you must buy resources from the bank
  | 'short'   // you can't pay it: not enough coins

export interface TradeLine { resource: Resource; n: number; each: number }

export interface CostView {
  kind: CostKind
  /** total coins this would cost you (printed coins + trading); 0 for free / chain */
  coins: number
  /** the printed coins, part of `coins` */
  printed?: number
  /** what you'd buy and at what price each (each = 2 + what the opponent's brown and grey cards make of it, or 1) */
  trade?: TradeLine[]
  /** resources you cover yourself (shown ticked in the breakdown) */
  own?: Resource[]
  /** the chain symbol that makes it free */
  chain?: string
  /** 'short': how many coins you have */
  have?: number
}

/** One slot of the structure as drawn. */
export interface SlotView {
  index: number
  card?: Card              // absent when face down
  faceUp: boolean
  taken: boolean
  accessible: boolean
  cost?: CostView          // only for accessible face-up cards
  /** Age III face-down cards: is it a Guild back? (the backs differ) */
  guild?: boolean
  mythology?: Mythology
  offering?: number
  /** selected (the card sheet is open on it) */
  selected?: boolean
  /** a first-game hint points at this one */
  hint?: boolean
  /** round 2: how many face-down cards taking this one would turn over */
  cover?: number
}

/** One side's city, summarised for a strip. */
export interface CitySummary {
  name: string
  you: boolean
  connected: boolean
  coins: number
  /** fixed production, by resource (brown/grey cards and Wonders) */
  produce: Partial<Record<Resource, number>>
  /** "one of" choices (yellow cards, Wonders) */
  choices: Resource[][]
  /** fixed trading prices this player has (yellow cards): these cost them 1 */
  trade: Resource[]
  science: Science[]
  shields: number
  /** points so far, as the end count would score them now (cards, Wonders, tokens, military, coins) */
  points: number
  /** cards by colour (counts) */
  colours: Partial<Record<CardColour, number>>
  progress: string[]
  wonders: { id: string; built: boolean; builtWith?: string; out?: boolean }[]
  /** Pantheon */
  offerings?: number[]
  divinities?: string[]
  /** Agora */
  conspiracies?: { id: string; prepared: boolean; used: boolean }[]   // yours only
  conspiracyCount?: number                                            // theirs: how many, face down
  senators?: number
  chambers?: number
}
