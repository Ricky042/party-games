// Heat: one car's deck. Pure: state in, new state out. `rand` is injected so tests are seeded.
import type { HeatCard, HeatDeckState } from '../../types/heat'

export const HAND_SIZE = 7
export type Rng = () => number

/** The value a card adds when played from the hand (a Stress card adds what its flip finds; Heat can't be played). */
export const speedOf = (c: HeatCard): number => (c === 's1' ? 1 : c === 's2' ? 2 : c === 's3' ? 3 : c === 's4' ? 4 : c === 'u5' ? 5 : 0)
/** Any card but Heat can be played (Stress too: playing it is the only way to be rid of it). */
export const isPlayable = (c: HeatCard) => c !== 'H'
/** Only the basic 1-4 cards carry a speedometer icon: a Stress or Boost flip stops on one of these. */
export const hasSpeedIcon = (c: HeatCard) => c === 's1' || c === 's2' || c === 's3' || c === 's4'

export function shuffle<T>(list: T[], rand: Rng): T[] {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** 12 basic cards, the 0, the 5, a Heat card and the track's Stress cards, shuffled; the first 7 are the hand. */
export function startingDeck(stress: number, rand: Rng): HeatDeckState {
  const all: HeatCard[] = ['s1', 's1', 's1', 's2', 's2', 's2', 's3', 's3', 's3', 's4', 's4', 's4', 'u0', 'u5', 'H', ...Array<HeatCard>(stress).fill('X')]
  const shuffled = shuffle(all, rand)
  return { deck: shuffled.slice(HAND_SIZE), hand: shuffled.slice(0, HAND_SIZE), discard: [] }
}

/** Turn the discard pile into a fresh draw deck when the draw deck is empty. */
function refill(d: HeatDeckState, rand: Rng): HeatDeckState {
  if (d.deck.length > 0 || d.discard.length === 0) return d
  return { ...d, deck: shuffle(d.discard, rand), discard: [] }
}

/** Draw up to `n` cards, reshuffling the discard pile when the draw deck runs out. */
export function draw(d: HeatDeckState, n: number, rand: Rng): HeatDeckState {
  let cur = d
  for (let i = 0; i < n; i++) {
    cur = refill(cur, rand)
    if (cur.deck.length === 0) break
    cur = { ...cur, deck: cur.deck.slice(1), hand: [...cur.hand, cur.deck[0]] }
  }
  return cur
}

export const drawToSeven = (d: HeatDeckState, rand: Rng) => draw(d, Math.max(0, HAND_SIZE - d.hand.length), rand)

/**
 * A Stress or Boost flip: turn cards from the draw deck, discarding each, until one with a speedometer icon appears
 * (the 0, the 5, Heat and Stress cards are discarded and the flip goes on). Returns the speed card found, or null if the
 * deck and discard pile ran dry. The found card goes to the discard pile too (it is played this turn).
 */
export function flipForSpeed(d: HeatDeckState, rand: Rng): { state: HeatDeckState; card: HeatCard | null } {
  let cur = d
  let reshuffled = false
  for (;;) {
    if (cur.deck.length === 0) {
      // the discard pile is turned over once per flip; a second empty deck means no speed card is left to find
      if (reshuffled || cur.discard.length === 0) return { state: cur, card: null }
      cur = refill(cur, rand)
      reshuffled = true
    }
    const card = cur.deck[0]
    cur = { ...cur, deck: cur.deck.slice(1), discard: [...cur.discard, card] }
    if (hasSpeedIcon(card)) return { state: cur, card }
  }
}
