// Every cue name the Heat pack has: the contract between Heat's screens and the pack that makes them (packs/heat.ts). A
// screen may only play a name from this list (a test checks the pack has each one). Add a name here and in the pack
// together. Also the pure timing that turns the replay (state.fx, played by FxLayer's director) into sounds: every time
// here is the picture's own (FxLayer.tsx, u/w.css), so the sound lands on what is drawn. No imports from utils/heat, so
// the audio chunk stays small.

export const HEAT_UI_CUES = ['tap', 'back', 'toggle', 'sheetIn', 'sheetOut', 'chip', 'copy', 'nope', 'cardUp', 'cardDown', 'botLevel', 'trackPick'] as const

export const HEAT_PLAY_CUES = [
  // the lobby
  'join', 'leave', 'botIn', 'botOut', 'startRace',
  // the upgrade draft
  'draftTurn', 'draftTake', 'draftOther',
  // planning: gears, cards, locking in
  'shiftUp', 'shiftDown', 'shiftHeat', 'lockIn', 'unlock', 'stall', 'otherLocked', 'reveal', 'roundStart', 'heatIn', 'engineEmpty',
  // your move
  'yourTurn', 'boost', 'adrenaline', 'cooldown', 'go', 'setSpeed', 'directPlay', 'accelerate', 'calm', 'salvage', 'slipOffer', 'slipYes', 'slipNo', 'draw',
  // the replay, on every phone: cars, flips, corners, spin outs
  'rev', 'pass', 'brake', 'slipstream', 'flipPast', 'flipTurn', 'speedPop', 'corner', 'cornerClean', 'heatPay', 'spinWarn', 'heatDrain', 'spin', 'stressIn', 'gearDrop', 'carHome',
  // after the race
  'raceAgain', 'toLobby',
] as const

export const HEAT_SCORE_CUES = ['lights', 'go1', 'lap', 'finalLap', 'finish', 'podiumWin', 'podiumPlace', 'podiumOut'] as const

export const HEAT_CUES = [...HEAT_UI_CUES, ...HEAT_PLAY_CUES, ...HEAT_SCORE_CUES] as const
export type HeatCue = (typeof HEAT_CUES)[number]

export const HEAT_BEDS = ['trackside'] as const

// ── pitch helpers (passed as a cue's pitch option) ──

/** The engine climbs a step a gear: semitones for gears 1 to 4. */
export function gearPitch(g: number): number {
  return [0, 3, 5, 8][Math.max(1, Math.min(4, Math.round(g))) - 1]
}
/** The "+N speed" pop rises with the card flipped. */
export const speedPitch = (n: number) => Math.max(0, Math.min(5, n)) * 2
/** The i-th Heat card onto a pile: one semitone higher each, capped at seven. */
export const heatStackPitch = (i: number) => Math.max(0, Math.min(7, i))

// ── the picture's own times ──

/** The start lights (u/w.css .au-lampseq, .au-go): lamp k lights at k × 0.7 s; all out, GO!, at 4.9 s. */
export const LAMP_STEP = 0.7
export const LIGHTS_OUT = 4.9
/** A flip reveal (FxLayer.tsx flipMs and Faces): skipped cards turn at i × 260 ms, the speed card at d0, the pop 380 ms on. */
export const FLIP_SKIP_MS = 260
export const FLIP_SKIP_SHOWN = 6
export const flipCardAt = (skipped: number) => Math.min(FLIP_SKIP_SHOWN, skipped) * FLIP_SKIP_MS + 200
/** A corner paid (FxLayer.tsx): flames at 300 + i × 160 ms, six at most. */
export const FLAME_MS = 300
export const FLAME_STEP = 160
/** A spin out's first beat drains the Heat pips at 500 + i × 140 ms (eight at most); its last brings Stress at 200 + i × 200. */
export const DRAIN_MS = 500
export const DRAIN_STEP = 140
export const STRESS_MS = 200
export const STRESS_STEP = 200
/** The podium (u/w.css .au-plinth): plinth k (0 third, 1 second, 2 first) rises at k × 0.55 + 0.3 s. */
export const PLINTH_STEP = 0.55
export const PLINTH_FIRST = 0.3

/** One sound of the replay: the cue, `at` ms into the event (before the director's speed), its gain and pitch. */
export interface FxCue { cue: HeatCue; at: number; gain?: number; pitch?: number }

/** The slice of a HeatFx the sound needs (types/heat.ts): its kind, its numbers and the cards it turned over. */
export interface FxLike { k: 'flip' | 'move' | 'corner' | 'spin'; v: number[]; cards: readonly string[] }

/** The sounds of one replay event at one stage, timed from the picture: the only place the replay is turned into sound.
 *  `mine` is this phone's own car (louder); `finishAt` is the track's finish distance; `driveMs` is the drive's length
 *  as the director shows it. Another car's sounds are quieter, and none carries a haptic. */
export function fxCues(fx: FxLike, stage: number, mine: boolean, o: { finishAt: number; driveMs: number; reduced: boolean }): FxCue[] {
  const g = mine ? 1 : 0.55
  const out: FxCue[] = []
  if (fx.k === 'flip') {
    const found = fx.v[0] === 1
    const skipped = Math.max(0, fx.cards.length - (found ? 1 : 0))
    if (o.reduced) return found ? [{ cue: 'speedPop', at: 0, gain: g, pitch: speedPitch(fx.v[1]) }] : [{ cue: 'flipPast', at: 0, gain: g }]
    for (let i = 0; i < Math.min(FLIP_SKIP_SHOWN, skipped); i++) out.push({ cue: 'flipPast', at: i * FLIP_SKIP_MS, gain: 0.6 * g })
    if (found) {
      const d0 = flipCardAt(skipped)
      out.push({ cue: 'flipTurn', at: d0, gain: g })
      out.push({ cue: 'speedPop', at: d0 + 380, gain: g, pitch: speedPitch(fx.v[1]) })
    }
    return out
  }
  if (fx.k === 'move') {
    const [from, to, , , slip] = fx.v
    const spaces = Math.abs(to - from)
    const home = from < o.finishAt && to >= o.finishAt
    if (o.reduced) {
      out.push({ cue: home ? (mine ? 'finish' : 'carHome') : 'brake', at: 0, gain: home ? 1 : g })
      return out
    }
    out.push({ cue: 'rev', at: 0, gain: g, pitch: Math.min(7, Math.round(spaces / 2)) })
    if (slip === 1) out.push({ cue: 'slipstream', at: 0, gain: g })
    if (o.driveMs >= 1400) out.push({ cue: 'pass', at: Math.round(o.driveMs * 0.45), gain: 0.8 * g })
    out.push({ cue: 'brake', at: Math.max(0, o.driveMs - 350), gain: 0.8 * g })
    if (home) out.push({ cue: mine ? 'finish' : 'carHome', at: Math.max(0, o.driveMs - 150) })
    return out
  }
  if (fx.k === 'corner') {
    const paid = fx.v[3] ?? 0
    if (paid <= 0) return [{ cue: 'cornerClean', at: 0, gain: g }]
    out.push({ cue: 'corner', at: 0, gain: g * Math.min(1, 0.5 + paid * 0.12) })
    for (let i = 0; i < Math.min(6, paid); i++) out.push({ cue: 'heatPay', at: FLAME_MS + i * FLAME_STEP, gain: 0.7 * g, pitch: heatStackPitch(i) })
    return out
  }
  // a spin out, three beats: the shortfall (Heat drains), the spin, back before the corner with Stress
  const had = fx.v[4] ?? 0
  const stress = fx.v[7] ?? 0
  if (stage === 0) {
    out.push({ cue: 'spinWarn', at: 0, gain: g })
    for (let i = 0; i < Math.min(8, had); i++) out.push({ cue: 'heatDrain', at: DRAIN_MS + i * DRAIN_STEP, gain: 0.6 * g, pitch: -heatStackPitch(i) })
  } else if (stage === 1) {
    out.push({ cue: 'spin', at: 0, gain: g })
  } else {
    out.push({ cue: 'gearDrop', at: 0, gain: g })
    for (let i = 0; i < Math.min(4, stress); i++) out.push({ cue: 'stressIn', at: STRESS_MS + i * STRESS_STEP, gain: g })
  }
  return out
}

/** How loud the track is: 0 the lobby or the draft (the crowd settling), 1 racing, 2 the final lap, 3 the race over. */
export type RaceTier = 0 | 1 | 2 | 3
export function raceTier(x: { phase: string; leaderLap: number; laps: number }): RaceTier {
  if (x.phase === 'ended') return 3
  if (x.phase === 'lobby' || x.phase === 'draft') return 0
  return x.leaderLap >= x.laps ? 2 : 1
}
