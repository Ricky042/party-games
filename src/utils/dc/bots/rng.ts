// The simulator's own random numbers (#113), kept apart from the engine's (st.seed): the policies' choices come from
// here, so the same --seed gives the same games move for move, and a policy change never reshuffles the decks.

export type Rng = () => number

/** mulberry32: the same generator the engine uses on st.seed. */
export function mulberry32(seed: number): Rng {
  let s = seed | 0
  return () => {
    s = (s + 0x6D2B79F5) | 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A 32-bit mix of a few numbers (murmur3's finaliser on each step). */
export function mix(...xs: number[]): number {
  let h = 0x9E3779B9
  for (const x of xs) {
    h = Math.imul(h ^ (x | 0), 0x85EBCA6B)
    h ^= h >>> 13
    h = Math.imul(h, 0xC2B2AE35)
    h ^= h >>> 16
  }
  return h >>> 0
}

/** The engine's deal seed for game `index` of a run seeded `seed`. */
export const dealSeed = (seed: number, index: number) => mix(seed, index, 1) & 0x7fffffff

/** The policies' generator for game `index` of a run seeded `seed`. */
export const policyRng = (seed: number, index: number) => mulberry32(mix(seed, index, 2))

/** One of `items`, at random. */
export const pick = <T,>(r: Rng, items: readonly T[]): T => items[Math.floor(r() * items.length)]
