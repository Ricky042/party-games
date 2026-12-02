// What a change of the Harmonies table sounds like. Every phone watches the same state, so every phone hears the same
// moves (yours, a friend's, a bot's) the moment they land, and nothing depends on hidden information (Harmonies has none).
// Pure: the previous state and the next one in, the cues out. HarmoniesAudio plays them.

import type { HarmoniesState } from '../../types/harmonies'

export interface SoundOut { cue: string; pitch?: number; gain?: number }

const live = (s: HarmoniesState | null | undefined) => !!s && (s.phase === 'playing' || s.phase === 'lastRound')

export function harmoniesSounds(prev: HarmoniesState | null | undefined, next: HarmoniesState | null | undefined, me: string): SoundOut[] {
  if (!prev || !next) return []
  const out: SoundOut[] = []

  // the lobby: someone joins or leaves
  if (prev.phase === 'lobby' && next.phase === 'lobby') {
    const a = Object.keys(prev.players).length, b = Object.keys(next.players).length
    if (b > a) out.push({ cue: 'join' })
    else if (b < a) out.push({ cue: 'leave' })
    return out
  }
  if (prev.phase === 'ended' && next.phase === 'lobby') return [{ cue: 'playAgain' }]

  // the start
  if ((prev.phase === 'lobby' && (next.phase === 'spirits' || next.phase === 'playing')) ) out.push({ cue: 'startGame' })
  if (prev.phase === 'spirits') {
    const kept = (s: HarmoniesState) => s.seatOrder.filter(id => !s.players[id]?.spiritChoice).length
    if (next.phase === 'spirits' && kept(next) > kept(prev) && !next.players[me]?.spiritChoice && prev.players[me]?.spiritChoice) out.push({ cue: 'spiritKeep' })
  }
  if (!live(next)) return out

  const sameTurn = live(prev) && prev.turn === next.turn && prev.round === next.round
  const ph = sameTurn ? prev.hand : undefined
  const nh = next.hand
  const who = next.players[next.turn]
  const mine = next.turn === me
  const quiet = mine ? 1 : 0.7

  if (sameTurn && nh) {
    // a dish taken
    if (ph?.spot == null && nh.spot != null) out.push({ cue: 'dish', gain: quiet })
    // tokens placed, each with its own voice, higher for each layer under it
    const before = ph?.placed.length ?? 0
    for (let k = before; k < nh.placed.length; k++) {
      const space = nh.placed[k]
      const colour = nh.tokens[nh.placedFrom[k]]
      if (space < 0) { out.push({ cue: 'putBack', gain: quiet }); continue }
      const layer = Math.max(0, (who?.board[space]?.stack.length ?? 1) - 1)
      out.push({ cue: `place:${colour}`, gain: quiet })
      // set on top of another token: a wooden click as it seats
      if (layer > 0) out.push({ cue: 'stack', gain: quiet })
    }
    // a card taken from the row
    if (!ph?.tookCard && nh.tookCard) out.push({ cue: 'cardTake', gain: quiet })
    // an animal placed; a card finished
    if ((nh.cubes?.length ?? 0) > (ph?.cubes?.length ?? 0)) {
      const was = prev.players[next.turn]?.finished.length ?? 0
      const now = who?.finished.length ?? 0
      out.push({ cue: now > was ? 'cardDone' : 'cube', gain: quiet })
    }
    // Undo: something this turn went away
    if ((nh.log?.length ?? 0) < (ph?.log?.length ?? 0) || (ph?.spot != null && nh.spot == null)) out.push({ cue: 'undo', gain: quiet })
  }

  // the turn passes
  if (live(prev) && !sameTurn) {
    if (prev.phase === 'playing' && next.phase === 'lastRound') out.push({ cue: 'lastRound' })
    out.push({ cue: 'refill', gain: 0.8 })
    out.push({ cue: mine ? 'yourTurn' : 'turnPass' })
  } else if (prev.phase === 'spirits' && mine) out.push({ cue: 'yourTurn' })

  return out
}
