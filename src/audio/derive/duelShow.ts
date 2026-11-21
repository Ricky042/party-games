// 7 Wonders Duel: which sounds play at which millisecond of a take's show, and which sting a cinematic gets. Pure, so
// it is tested; TakeShow and Cinema play the results. The times are the show's own (TakeShow's flyAt, landAt, sciAt and
// the sequence's timing), so the sound lands with what is seen.

import type { Beat } from '../../screens/duelSequence'
import { WONDER_KEY } from '../../components/duel/nile/ids'

export interface TimedCue { at: number; cue: string }

export interface ShowTimes {
  beat: Beat
  mine: boolean
  /** ms after the show starts */
  flyAt: number
  landAt: number
  sciAt: number
  showMs: number
  /** the War tab's peek, its pawn delay and token delay inside it, and the steps the pawn walks */
  peek: [number, number] | null
  pawnAt: number
  tokenAt: number
  steps: number
  tokenLost: boolean
  /** which resource a brown or grey card makes first */
  resource?: string
}

const LAND_BY_BEAT: Partial<Record<Beat, string>> = { coin: 'coins', vp: 'vp', any: 'cardLand', discard: 'discard' }
const RESOURCE_CUE: Record<string, string> = { wood: 'wood', clay: 'clay', stone: 'stone', glass: 'glass', papyrus: 'papyrus' }

/** The cues of one take's show, in time order. */
export function showCues(t: ShowTimes): TimedCue[] {
  const out: TimedCue[] = []
  const add = (at: number, cue: string) => out.push({ at: Math.max(0, Math.round(at)), cue })
  if (!t.mine) add(0, 'cardRise')
  if (t.beat === 'wonder') {
    add(t.flyAt, 'cardFly')
    add(t.mine ? 350 : 800, 'wonderTile')
    add(t.showMs - 520, 'wonderSwell')
  } else if (t.beat === 'war') {
    add(t.flyAt, 'cardFly')
    if (t.peek) {
      add(t.peek[0], 'warTab')
      for (let i = 0; i < t.steps; i++) add(t.peek[0] + t.pawnAt + i * 240, 'pawnStep')
      add(t.landAt, 'shield')
      if (t.tokenLost) add(t.peek[0] + t.tokenAt, 'tokenLoss')
    } else add(t.landAt, 'shield')
  } else if (t.beat === 'sci') {
    add(t.sciAt, 'scienceTab')
    add(t.flyAt, 'cardFly')
    add(t.landAt, 'scienceLand')
  } else if (t.beat === 'brown' || t.beat === 'grey') {
    add(t.flyAt, 'cardFly')
    add(t.landAt, RESOURCE_CUE[t.resource ?? ''] ?? (t.beat === 'brown' ? 'wood' : 'clay'))
  } else {
    add(t.flyAt, 'cardFly')
    add(t.landAt, LAND_BY_BEAT[t.beat] ?? 'cardLand')
  }
  return out.sort((a, b) => a.at - b.at)
}

/** The sting for a cinematic (CinemaKey in components/duel/nile/Cinema). */
export function cinemaCue(key: string): string {
  // each Wonder has its own score, keyed by the mockup's short name (pyramids, artemis, ...)
  if (key.startsWith('wonder:')) { const id = key.slice(7); return `wonder:${WONDER_KEY[id] ?? id}` }
  switch (key) {
    case 'age1': return 'ageDawn'
    case 'age2': return 'ageDay'
    case 'age3': return 'ageDusk'
    case 'warW': return 'warWin'
    case 'warL': return 'warLose'
    case 'sciW': return 'sciWin'
    case 'sciL': return 'sciLose'
    case 'civW': return 'civWin'
    case 'civL': return 'civLose'
    case 'pair': return 'pairSting'
    case 'token': return 'tokenSting'
    case 'again': return 'again'
    case 'coins2': case 'coins5': return 'coinLoss'
    case 'eighth': return 'eighth'
    default: return 'announce'
  }
}
