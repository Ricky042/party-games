// Interface copy that depends on data (HANDOFF_unified.md §6). Pure, so it's unit-testable.
import { chunkCode } from './utils'

export const NAME_RULE = 'Use letters, numbers, spaces, hyphens, apostrophes or full stops.'
export const CODE_INCOMPLETE = 'Enter all 6 characters of the room code.'

/** Turns the raw errors from useGame.joinGame / validateName into interface copy. */
export function joinErrorCopy(raw: string, code: string): string {
  const r = raw.toLowerCase()
  if (r.includes('not found')) return `There’s no room ${chunkCode(code)} right now. Check the code with your host, then try again.`
  if (r.includes('already started')) return 'That game has already started. Ask your host to let you know when the next one opens.'
  if (r.includes('already taken')) return 'Someone in that room already has that name. Add an initial or use a nickname.'
  if (r.includes('same as the room code')) return 'Your name can’t be the room code. Use your own name.'
  if (r.includes('can only contain') || r.includes('cannot be empty')) return NAME_RULE
  return raw
}

/** Parses a player range like '5–15', '4–8+', '6+' or '2–6' into [min, max]. */
export function parsePlayers(range: string): [number, number] {
  const nums = (range.match(/\d+/g) ?? []).map(Number)
  const min = nums[0] ?? 0
  const openEnded = range.trim().endsWith('+')
  const max = openEnded ? Infinity : (nums[1] ?? min)
  return [min, max]
}

/** More games filter: does a game fit this many players? '10+' means 10 or more. */
export function fitsPlayers(range: string, filter: number | '10+'): boolean {
  const [min, max] = parsePlayers(range)
  if (filter === '10+') return max >= 10
  return filter >= min && filter <= max
}
