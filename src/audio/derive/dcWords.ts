// The sound that goes with a comic word on a beat (KA-CHING!, ZAP!, SEALED!, ...), and the gate that keeps a busy moment
// from becoming a pile of sound. Cue names are only ever the ones in dcCues.ts. Nothing here touches the audio engine:
// beats call wordCue() when they plan a ghost, and useDcMotion offers each cue to a SfxGate before it plays.

import type { CueOpts } from '../types'
import { DC_SCORE_CUES } from './dcCues'

/** Words that say something the screen already plays a sound for (or that make no sound at all). */
export const SILENT = new Set([
  'YOUR TURN',               // yourTurn plays from the screen
  'LOCATION · STAYS ALL GAME',
  'CARD UNDER HERO', 'CARD BACK ON DECK', 'UNDER YOUR HERO · ATROCITUS', 'BACK ON TOP OF YOUR DECK',
  'REFILL', 'CYCLED', 'NEXT OUT', 'WEAKNESS STACK +1',
  '+1', '+1 DISCARD', '+1 CARD',
])

const WORDS: Record<string, string> = {
  'KA-CHING': 'kaChing', ZAP: 'zap', WHAM: 'wham', ZRAKK: 'zrakk', KLIK: 'klik', FWUMP: 'fwump', WHOOM: 'whoom', POW: 'pow',
  CLANG: 'clang', BLOCKED: 'stamp', BOUGHT: 'stamp', DEFEATED: 'stamp', RETURNED: 'stamp', OOF: 'oof', 'KA-BOOM': 'kaBoom',
  RRRIP: 'rrrip', UGH: 'ugh', BLEGH: 'blegh', SHUFFLE: 'shuffle', FROZEN: 'frozen', THAWED: 'thawed', OMMMM: 'ommm',
  SEALED: 'seal', SURGE: 'surge', RISE: 'rise', UNDYING: 'undying', MADNESS: 'madness', FALLEN: 'fallen',
  'KNOCKED OUT': 'knockedOut', CALLED: 'called', REBORN: 'reborn', RESTORED: 'restored',
  // War of Light's keywords (each its own sound: packs/dcWolKeywords.ts)
  DEVOUR: 'devour', RESURRECT: 'resurrect', DREDGE: 'dredge', MILL: 'mill', DELIRIUM: 'delirium', TITHE: 'tithe', EVOLVE: 'evolve',
  RECALL: 'recall', DELVE: 'delve', ENTOMB: 'entomb', EMBER: 'ember', 'IT RETURNS': 'returned', '+WILL': 'willGain', 'WILL SPENT': 'willSpend', CRACK: 'slotDestroyed',
}

/** The word with its count and its ×2 taken off: "3 SEALED!" -> "SEALED", "MADNESS! ×2" -> "MADNESS", "SURGE! SURGE!" -> "SURGE". */
function bare(text: string) {
  let s = text.trim().toUpperCase().replace(/\s*[×X]\s*\d+$/, '').replace(/^\d+\s+/, '')
  s = s.replace(/[!.…\s]+$/, '')
  const twice = s.match(/^(.+?)[!.…]?\s+\1$/)
  return twice ? twice[1] : s
}

/** The cue for a word, or null when it is silent (or not a sound word). */
export function wordCue(text: string): string | null {
  const t = text.trim().toUpperCase()
  if (SILENT.has(t) || SILENT.has(bare(t))) return null
  const w = bare(t)
  if (WORDS[w]) return WORDS[w]
  if (w.startsWith('HAUNT')) return 'haunt'
  if (/^CALL \+\d/.test(w)) return 'chipPop'
  if (/· (DRAW \d+|MADNESS)$/.test(w)) return 'tagPop'
  // "+2 POWER", "+1 CYBORG": a tag worth Power; a bare "+3", "+2 VP", "+1 CARD(S)" or "+1 DISCARD" says nothing of its own
  if (/^\+\d+ (?!VP$|CARDS?$|DISCARD$)[A-Z]/.test(w)) return 'powerTag'
  return null
}

/** What goes with the cue: the second MADNESS! of a pair is a little higher, a batch of seals climbs. */
export function wordOpts(text: string): CueOpts | undefined {
  const t = text.trim().toUpperCase()
  if (/MADNESS.*[×X]\s*2$/.test(t)) return { pitch: 3 }
  const n = t.match(/^(\d+)\s+SEALED/)
  if (n) return { pitch: Math.min(8, (+n[1] - 1) * 2) }
  return undefined
}

const SCENES = new Set<string>(DC_SCORE_CUES)
const BIG = new Set(['pow', 'kaBoom', 'boom', 'clang'])
const FLY = new Set(['cardFly', 'cardLand', 'sweep', 'discard', 'turnPass'])
const TICKS = new Set(['deal', 'refill', 'discFlip', 'tagPop', 'chipPop', 'reflow', 'topdeck', 'answered'])

/** 3 scores, villain themes and the big words; 2 words and the rest; 1 flying and landing; 0 ticks. */
export function cuePriority(name: string): 0 | 1 | 2 | 3 {
  if (SCENES.has(name) || /^(villain|defeat|commander):/.test(name) || BIG.has(name)) return 3
  if (TICKS.has(name)) return 0
  if (FLY.has(name)) return 1
  return 2
}

/**
 * A busy moment (a Play All, a whole turn's cleanup) must not become a wall of sound. In any 500 ms window at most 7
 * calls and 4 ticks go through; past that, a call goes only if it outranks the quietest one already in the window, so
 * the lowest priority drops first. `offer` plays the call (or doesn't) and says which.
 */
export class SfxGate {
  private seen: { at: number; pri: number }[] = []
  constructor(private now: () => number = () => Date.now()) {}
  offer(name: string, _o: CueOpts | undefined, play: () => void): boolean {
    const t = this.now()
    this.seen = this.seen.filter(x => t - x.at < 500)
    const pri = cuePriority(name)
    if (pri === 0 && this.seen.filter(x => x.pri === 0).length >= 4) return false
    if (this.seen.length >= 7 && pri <= Math.min(...this.seen.map(x => x.pri))) return false
    this.seen.push({ at: t, pri })
    play()
    return true
  }
}
