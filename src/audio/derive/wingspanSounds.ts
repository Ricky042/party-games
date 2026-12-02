// What a change of a Wingspan Pocket room sounds like, worked out from the state alone (the screens are not touched):
// the log's new lines say what was done, the turn says whose go it is, the phase says start and end. Pure: the state
// before and after in, the cues out, each with an offset (ms) so a few sounds in one change are spread as the moves
// were made. Nothing depends on hidden information: only what the log already shows to everyone is used (a Pokémon
// played is on the table; an item drawn from a deck is not named, so every draw sounds alike).

import type { WingspanLogEntry, WingspanState } from '../../types/wingspan'
import { WINGSPAN_POKEMON } from '../../data/wingspanPokemon'
import { wingspanWinners } from '../../utils/wingspan/wingspanScore'

export interface WingspanSoundOut { cue: string; at?: number; pitch?: number; gain?: number }

const WATER = new Set(['Water', 'Ice'])
const SKY = new Set(['Flying', 'Bug', 'Fairy', 'Psychic', 'Dragon', 'Ghost', 'Electric'])

/** The kind of ground a Pokémon is caught on: by its first type. */
export function groundOf(card: string | undefined): 'Sky' | 'Water' | 'Earth' {
  const t = (card && WINGSPAN_POKEMON[card]?.types?.[0]) || ''
  return WATER.has(t) ? 'Water' : SKY.has(t) ? 'Sky' : 'Earth'
}

const same = (a: WingspanLogEntry, b: WingspanLogEntry) => a.p === b.p && a.k === b.k && a.c === b.c && a.n === b.n

/** The log lines that are new: the log keeps only its last lines, so find where the old tail meets the new one. */
export function newLogLines(before: WingspanLogEntry[], after: WingspanLogEntry[]): WingspanLogEntry[] {
  if (after.length === 0) return []
  for (let shift = 0; shift <= before.length; shift++) {
    // the old log, with some lines gone from its front, must be the start of the new log
    const old = before.slice(shift)
    if (old.length > after.length) continue
    if (old.every((e, i) => same(e, after[i]))) return after.slice(old.length)
  }
  return after
}

function lineSounds(e: WingspanLogEntry, me: string): WingspanSoundOut[] {
  const quiet = e.p && e.p !== me ? 0.8 : 1
  const o = (cue: string, extra: Partial<WingspanSoundOut> = {}): WingspanSoundOut => ({ cue, gain: quiet, ...extra })
  switch (e.k) {
    case 'play': return [o('catch' + groundOf(e.c))]
    case 'draw': return [o('drawCard')]
    case 'drawFood': case 'gain': return [o('item')]
    case 'eggs': return Array.from({ length: Math.max(1, Math.min(3, e.n ?? 1)) }, (_, i) => o('egg', { at: i * 130, pitch: i * 2 }))
    case 'layEgg': return [o('egg')]
    case 'clear': return [o('clearItems')]
    case 'power': case 'copyGreen': return [o('power')]
    case 'tuck': return [o('train')]
    case 'huntWin': return [o('huntWin')]
    case 'huntMiss': return [o('huntMiss')]
    case 'discard': return [o(e.n === -1 ? 'eggLost' : 'discard')]
    case 'reshuffle': return [o('reshuffle', { gain: 0.8 })]
    case 'pass': return [o('pass')]
    case 'final': return [o('finalRound', { gain: 1 })]
    default: return []
  }
}

export function wingspanSounds(before: WingspanState, st: WingspanState, me: string): WingspanSoundOut[] {
  const out: WingspanSoundOut[] = []
  if (before.phase === 'lobby' && st.phase === 'playing') return [{ cue: 'startGame' }]
  if (before.phase === 'ended' && st.phase === 'lobby') return [{ cue: 'playAgain' }]
  if (st.phase !== 'playing' && !(before.phase === 'playing' && st.phase === 'ended')) return out

  // the lines the log gained, one after another
  let t = 0
  for (const e of newLogLines(before.log ?? [], st.log ?? [])) {
    const cues = lineSounds(e, me)
    for (const c of cues) out.push({ ...c, at: t + (c.at ?? 0) })
    if (cues.length) t += 160 + Math.max(0, ...cues.map(c => c.at ?? 0))
  }

  if (before.phase === 'playing' && st.phase === 'ended') {
    const mine = st.players[me] != null
    const won = mine && wingspanWinners(st).winners.includes(me)
    out.push({ cue: mine ? (won ? 'win' : 'lose') : 'roundEnd', at: t + 500 })
    return out
  }
  if ((st.round ?? 0) > (before.round ?? 0)) out.push({ cue: 'roundEnd', at: t + 150 })
  // your go begins (a change of whose turn it is, never a rerun of the same state)
  if (st.turn && st.turn.step === 'action' && st.turn.player === me && before.turn?.player !== me) {
    out.push({ cue: 'yourTurn', at: t + ((st.round ?? 0) > (before.round ?? 0) ? 1100 : 450) })
  }
  return out
}
