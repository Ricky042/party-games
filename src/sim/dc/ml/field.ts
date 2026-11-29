// War of Light ML bot (docs/ml.md): the field a candidate is tested against: several opponents, drawn into the other
// seats a chunk of games at a time. The draw depends only on the seed, the player count and the chunk, so two runs with
// the same seed (a candidate and the champion) meet the same opponents on the same deals. Pure, tested.
import { mix, mulberry32 } from '../../../utils/dc/bots/rng'

/** Games a draw lasts: the pool's chunk, in which the candidate sits at each seat in turn. */
export const FIELD_CHUNK = 10

/** The opponents of chunk `chunk` (games chunk·10 onwards) at `players`: players − 1 of the field's bots, a bot able to
 *  fill more than one seat. */
export function drawField(field: readonly string[], seed: number, players: number, chunk: number): string[] {
  if (!field.length) throw new Error('field: no opponents')
  const r = mulberry32(mix(seed, players, chunk))
  return Array.from({ length: players - 1 }, () => field[Math.floor(r() * field.length)])
}

/** The model file an `x:m=<file>` bot spec names that isn't there, or null. Such a bot would play without its model and
 *  nothing would say so (bots.ts). */
export function missingModel(spec: string, exists: (path: string) => boolean): string | null {
  if (!spec.startsWith('x:')) return null
  const m = spec.slice(2).split(',').find(kv => kv.startsWith('m='))?.slice(2)
  return m && m !== 'shipped' && m !== 'none' && !exists(m) ? m : null
}
