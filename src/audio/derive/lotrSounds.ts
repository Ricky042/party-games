// What a Middle-earth beat sounds like. The beat player (components/lotr/BeatsV2.tsx) plays the engine's events one beat
// at a time on every phone, so each beat's sound starts with its beat: timed by the show itself, sped up with it while
// catching up, and never on a reload (a reload replays no beats). Pure: the beat's event in, the cues out, each with an
// offset (ms at 1×) inside the beat. Nothing depends on hidden information: Middle-earth has none, and the side a move
// belongs to (the Fellowship's harp, Sauron's choir) is on the table for both players.

import type { LotrEvent, LotrState } from '../../types/lotr'
import { CARDS } from '../../data/lotrCards'

export interface LotrSoundOut { cue: string; at?: number; pitch?: number; gain?: number }

/** One step of the Quest's walk (RoadV3: 170 ms walking, 50 held). */
export const QUEST_STEP_MS = 220

/** A beat's event: the engine's, or the beat player's own (the other player's move told, their kept token told). */
export type BeatEvent = LotrEvent | { kind: 'popup' } | { kind: 'keepTell'; by: string }

export function lotrBeatSounds(ev: BeatEvent, st: LotrState | null | undefined, me: string): LotrSoundOut[] {
  const fellowship = (id: string) => st?.players[id]?.side === 'fellowship'
  const quiet = 'by' in ev && ev.by !== me ? 0.8 : 1
  switch (ev.kind) {
    case 'popup': return [{ cue: 'theirMove' }]
    case 'take': {
      if (ev.what === 'discard') return [{ cue: 'discard', gain: quiet }]
      // the card's colour lifts its note a little: each kind lands a step apart
      const colour = CARDS[ev.cardId]?.colour
      const pitch = colour ? ['grey', 'yellow', 'blue', 'green', 'red', 'purple'].indexOf(colour) * 2 : 0
      return [{ cue: 'take', pitch, gain: quiet }]
    }
    case 'reveal': return ev.slots.length ? [{ cue: 'reveal' }] : []
    case 'coins': return ev.amount > 0 ? [{ cue: 'coin', gain: quiet, pitch: Math.min(ev.amount, 6) - 1 }] : []
    case 'loseCoin': return [{ cue: 'coinLose' }]
    case 'quest': {
      const steps = Math.max(0, ev.to - ev.from)
      const cue = fellowship(ev.by) ? 'stepFellowship' : 'stepNazgul'
      return Array.from({ length: steps }, (_, i) => ({ cue, at: i * QUEST_STEP_MS, pitch: Math.min(i, 5), gain: quiet }))
    }
    case 'bonus': return [{ cue: 'bonus' }]
    case 'units': return ev.fought > 0 ? [{ cue: 'units', gain: quiet }, { cue: 'battle', at: 420 }] : [{ cue: 'units', gain: quiet }]
    case 'move': return ev.fought > 0 ? [{ cue: 'march', gain: quiet }, { cue: 'battle', at: 520 }] : [{ cue: 'march', gain: quiet }]
    case 'removeUnit': return [{ cue: 'unitLost' }]
    case 'removeFortress': return [{ cue: 'fortressFalls' }]
    case 'fortress': return [{ cue: 'fortress', gain: quiet }]
    case 'landmark': return [{ cue: 'landmark', gain: quiet }]
    case 'keep': return ev.by === me ? [{ cue: 'keep' }] : []
    case 'keepTell': return [{ cue: 'keep', gain: 0.8 }]
    case 'discardGrey': return [{ cue: 'discard', gain: quiet }]
    case 'fromDiscard': return [{ cue: 'take', gain: quiet }]
    case 'lit': return ev.on ? [{ cue: 'brazier', gain: quiet }] : []
    case 'again': return [{ cue: 'again', gain: quiet }]
    case 'chapter': return [{ cue: 'chapter', pitch: (ev.chapter - 1) * 2 }]
  }
  return []
}
