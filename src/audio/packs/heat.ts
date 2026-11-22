// Heat's sound: race day at the touge. Engines rev with each gear, cards flick and slap, Heat cards sizzle onto the pile,
// tyres squeal through the corners, the slipstream rushes, a spin out screams and grinds, the last-lap bell rings, the
// crowd roars at the line and brass and a distorted guitar play the podium. The kit is heatKit.ts (recorded guitar,
// brass, bell, kit, whistle, crowd and whoosh, each with a synth stand-in; synthesized engines, tyres, steam and the PA).
// Musical notes are E Mixolydian. The `trackside` bed (heatBed.ts) is the distant crowd and PA. The cue names are
// derive/heatCues.ts; the screens' wiring is screens/heat/sound.ts.

import type { SoundPack } from '../types'
import { HEAT_PLAY_CUES, HEAT_SCORE_CUES, HEAT_UI_CUES } from '../derive/heatCues'
import { LAMP_STEP, LIGHTS_OUT, PLINTH_FIRST, PLINTH_STEP } from '../derive/heatCues'
import { HEAT, M, airHorn, beep, bell, brass, brassChord, click, clunk, crowd, crowdSynth, downshift, engine, flick, gtr, hit, pa, power, sizzle, slap, squeal, steam, upshift, whoosh } from './heatKit'
import { tracksideBed } from './heatBed'

export { HEAT, wantHeat } from './heatKit'

/** The plinths rise third, second, first: a kick and a brass stab on each, climbing A3, B3, E4. */
function plinths(s: Parameters<typeof hit>[0], g: number) {
  ;[M.A3, M.B3, M.E4].forEach((m, k) => {
    const at = PLINTH_FIRST + k * PLINTH_STEP
    hit(s, 'kick', { at, gain: 0.4 * g })
    brass(s, m, { at, gain: 0.26 * g, dur: 0.35 })
  })
}

export const heatPack: SoundPack = {
  id: 'heat',
  name: 'Heat: race day at the touge',
  groups: [
    { label: 'Interface: the cockpit', cues: HEAT_UI_CUES },
    { label: 'Lobby and draft', cues: ['join', 'leave', 'botIn', 'botOut', 'startRace', 'draftTurn', 'draftTake', 'draftOther', 'raceAgain', 'toLobby'] },
    { label: 'Planning: gears, cards, locking in', cues: ['shiftUp', 'shiftDown', 'shiftHeat', 'lockIn', 'unlock', 'stall', 'otherLocked', 'reveal', 'roundStart', 'heatIn', 'engineEmpty'] },
    { label: 'Your move', cues: ['yourTurn', 'boost', 'adrenaline', 'cooldown', 'go', 'setSpeed', 'directPlay', 'accelerate', 'calm', 'salvage', 'slipOffer', 'slipYes', 'slipNo', 'draw'] },
    { label: 'The replay: cars, flips, corners, spin outs', cues: ['rev', 'pass', 'brake', 'slipstream', 'flipPast', 'flipTurn', 'speedPop', 'corner', 'cornerClean', 'heatPay', 'spinWarn', 'heatDrain', 'spin', 'stressIn', 'gearDrop', 'carHome'] },
    { label: 'Race moments: lights, laps, the line, the podium', cues: HEAT_SCORE_CUES },
  ],
  // an open-air track: a short room
  space: 0.22,
  banks: [HEAT],
  // matched by ear (npm run ear -- heat "*" --key E-mixo) to Home's and the shared taps (rms about -51) and Tend's results (-30)
  trim: {
    botLevel: 0.45, trackPick: 0.5, botIn: 0.55, botOut: 0.55, leave: 0.55, toLobby: 0.7,
    shiftUp: 0.7, shiftDown: 0.7, stall: 0.75, carHome: 1.6,
    finish: 0.95, finalLap: 0.95, podiumWin: 0.65, go1: 0.8, lap: 1.15,
  },
  scenes: ['lights', 'podiumWin', 'podiumPlace', 'podiumOut'],
  cues: {
    // ── interface: the cockpit ──
    tap: s => click(s, { gain: 0.5 }),
    back: s => { click(s, { gain: 0.45 }); clunk(s, { at: 0.05, gain: 0.4 }) },
    toggle: s => { click(s, { gain: 0.45 }); click(s, { at: 0.05, gain: 0.4 }) },
    sheetIn: s => { whoosh(s, { dur: 0.35, gain: 0.3 }); gtr(s, M.E5, { at: 0.12, gain: 0.08, vel: 0.4, dur: 0.6 }) },
    sheetOut: s => { s.noise({ dur: 0.25, gain: 0.07, filter: 'bandpass', freq: 3200, to: 900, q: 1, attack: 0.02 }); clunk(s, { at: 0.08, gain: 0.25 }) },
    chip: s => { click(s, { gain: 0.4 }); bell(s, M.E5, { at: 0.04, gain: 0.08, dur: 0.6 }) },
    copy: s => { click(s, { gain: 0.35 }); click(s, { at: 0.07, gain: 0.35 }); bell(s, M.B4, { at: 0.1, gain: 0.12, dur: 0.9 }) },
    // a wrong move, said by the car: two clunks and a falling tone, never a buzzer
    nope: s => {
      clunk(s, { gain: 0.45 })
      clunk(s, { at: 0.1, gain: 0.35 })
      s.tone({ at: 0.04, freq: 220, to: 175, type: 'triangle', dur: 0.25, gain: 0.08 })
    },
    cardUp: s => flick(s, { gain: 0.55 }),
    cardDown: s => { flick(s, { gain: 0.4 }); s.tone({ freq: s.hz(600), type: 'sine', dur: 0.02, gain: 0.04, attack: 0.001 }) },
    botLevel: s => { clunk(s, { gain: 0.35 }); engine(s, { at: 0.03, dur: 0.25, from: 70, to: 95, gain: 0.25, rasp: 0.2 }) },
    trackPick: s => { engine(s, { dur: 0.45, from: 65, to: 115, gain: 0.35 }); power(s, M.E3, { at: 0.18, gain: 0.25, dur: 0.6 }) },

    // ── the lobby ──
    join: s => { crowdSynth(s, { dur: 1.2, gain: 0.3, swell: true }); power(s, M.E3, { at: 0.1, gain: 0.3, dur: 0.7 }) },
    leave: s => engine(s, { dur: 1.1, from: 105, to: 58, gain: 0.3, pan: 0, panTo: 0.8, lp: 0.7 }),
    // a bot rolls up: the starter whines, the engine catches
    botIn: s => {
      s.noise({ dur: 0.32, gain: 0.08, filter: 'bandpass', freq: 1400, to: 1900, q: 4 })
      engine(s, { at: 0.3, dur: 0.8, from: 38, to: 68, gain: 0.4, rasp: 0.35 })
    },
    botOut: s => engine(s, { dur: 0.6, from: 70, to: 30, gain: 0.35, rasp: 0.15 }),
    startRace: s => {
      hit(s, 'kick', { gain: 0.5 })
      power(s, M.E2, { gain: 0.42, dur: 1.2 })
      engine(s, { at: 0.05, dur: 1.1, from: 60, to: 130, gain: 0.32, pan: -0.4 })
      engine(s, { at: 0.18, dur: 1.0, from: 58, to: 125, gain: 0.28, pan: 0.4 })
      hit(s, 'crash', { at: 0.05, gain: 0.25 })
    },

    // ── the draft ──
    draftTurn: s => { bell(s, M.E5, { gain: 0.18, dur: 1 }); click(s, { gain: 0.3 }) },
    draftTake: s => { slap(s, { gain: 0.55 }); power(s, M.A2, { at: 0.04, gain: 0.25, dur: 0.5 }) },
    draftOther: s => flick(s, { gain: 0.3, pan: 0.3 }),

    // ── planning ──
    shiftUp: s => { clunk(s, { gain: 0.35 }); upshift(s, { at: 0.02, gain: 0.42 }) },
    shiftDown: s => { clunk(s, { gain: 0.35 }); downshift(s, { at: 0.02, gain: 0.4 }) },
    // a two-step shift costs a Heat card
    shiftHeat: s => { sizzle(s, { at: 0.15, gain: 0.5 }); steam(s, { at: 0.2, gain: 0.3, dur: 0.35 }) },
    lockIn: s => {
      clunk(s, { gain: 0.45 })
      hit(s, 'kick', { at: 0.02, gain: 0.4 })
      power(s, M.E2, { at: 0.03, gain: 0.3, dur: 0.5 })
      engine(s, { at: 0.04, dur: 0.9, from: 75, to: 92, gain: 0.25, rasp: 0.2 })
    },
    unlock: s => { clunk(s, { gain: 0.4 }); click(s, { at: 0.06, gain: 0.3 }); engine(s, { at: 0.05, dur: 0.5, from: 90, to: 50, gain: 0.2 }) },
    // too few playable cards: the engine coughs and dies back to first
    stall: s => {
      ;[0, 0.22, 0.5].forEach((at, i) => engine(s, { at, dur: 0.16, from: 60 - i * 6, to: 42 - i * 4, gain: 0.35, rasp: 0.5, release: 0.03 }))
      s.noise({ at: 0.62, dur: 0.12, gain: 0.08, filter: 'lowpass', freq: 600 })
      s.tone({ at: 0.7, freq: 220, to: 165, type: 'triangle', dur: 0.35, gain: 0.07 })
    },
    otherLocked: s => { const p = s.vary(0.6) - 1; click(s, { gain: 0.25, pan: p }); engine(s, { at: 0.03, dur: 0.3, from: 70, to: 95, gain: 0.15, pan: p, lp: 0.6 }) },
    // every plan turned over at once: a riffle, a crash, and the grid revving
    reveal: s => {
      for (let i = 0; i < 6; i++) flick(s, { at: i * 0.03, gain: 0.35, pan: -0.5 + i * 0.2 })
      hit(s, 'crash', { at: 0.2, gain: 0.3 })
      hit(s, 'kick', { at: 0.2, gain: 0.4 })
      engine(s, { at: 0.22, dur: 0.7, from: 60, to: 110, gain: 0.25, pan: -0.5 })
      engine(s, { at: 0.3, dur: 0.6, from: 62, to: 115, gain: 0.22, pan: 0.5 })
    },
    // the pit radio: a two-tone blip through static
    roundStart: s => {
      beep(s, 1000, { gain: 0.3, dur: 0.05 })
      beep(s, 1320, { at: 0.09, gain: 0.3, dur: 0.07 })
      s.noise({ dur: 0.25, gain: 0.03, filter: 'bandpass', freq: 1800, q: 1.5 })
    },
    // Heat cards land in your hand: sizzles climbing the pile
    heatIn: s => { for (let i = 0; i < 3; i++) sizzle(s, { at: i * 0.08, gain: 0.45 - i * 0.05 }) },
    // the engine is out of Heat: a dash warning and a hiss
    engineEmpty: s => {
      beep(s, 659, { gain: 0.35, dur: 0.12 }); beep(s, 523, { at: 0.15, gain: 0.35, dur: 0.12 })
      beep(s, 659, { at: 0.36, gain: 0.3, dur: 0.12 }); beep(s, 523, { at: 0.51, gain: 0.3, dur: 0.18 })
      steam(s, { at: 0.1, gain: 0.35, dur: 0.8 })
    },

    // ── your move ──
    yourTurn: s => {
      bell(s, M.E5, { gain: 0.2, dur: 1.2 })
      power(s, M.E3, { at: 0.04, gain: 0.25, dur: 0.6 })
      engine(s, { at: 0.06, dur: 0.4, from: 70, to: 110, gain: 0.25 })
    },
    // a turbo spool and its blow-off
    boost: s => {
      s.tone({ freq: 400, to: 2300, type: 'sine', dur: 0.5, gain: 0.05, attack: 0.3 })
      engine(s, { dur: 0.5, from: 80, to: 145, gain: 0.35, rasp: 0.4 })
      s.noise({ at: 0.5, dur: 0.22, gain: 0.14, filter: 'highpass', freq: 3000, to: 5000, q: 0.6 })
      hit(s, 'kick', { at: 0.5, gain: 0.35 })
    },
    adrenaline: s => {
      hit(s, 'kick', { gain: 0.45 }); hit(s, 'kick', { at: 0.17, gain: 0.35 })
      brass(s, M.B4, { at: 0.3, gain: 0.25, dur: 0.25 })
      brass(s, M.E5, { at: 0.48, gain: 0.3, dur: 0.7 })
    },
    cooldown: s => { steam(s, { gain: 0.45, dur: 0.6 }); bell(s, M.B4, { at: 0.05, gain: 0.06, dur: 0.8 }) },
    // the launch
    go: s => {
      hit(s, 'kick', { gain: 0.5 })
      engine(s, { dur: 1.0, from: 60, to: 150, gain: 0.42, rasp: 0.45 })
      hit(s, 'crash', { at: 0.15, gain: 0.2 })
    },
    setSpeed: s => { slap(s, { gain: 0.5 }); bell(s, M.E5, { at: 0.03, gain: 0.14, dur: 0.9 }) },
    directPlay: s => { slap(s, { gain: 0.5 }); power(s, M.A2, { at: 0.04, gain: 0.28, dur: 0.55 }) },
    accelerate: s => { click(s, { gain: 0.3 }); engine(s, { at: 0.02, dur: 0.4, from: 85, to: 125, gain: 0.32 }) },
    calm: s => { s.noise({ dur: 0.8, gain: 0.06, filter: 'lowpass', freq: 800, to: 400, attack: 0.15 }); bell(s, M.B4, { at: 0.1, gain: 0.12, dur: 1.2 }) },
    salvage: s => { for (let i = 0; i < 4; i++) flick(s, { at: i * 0.06, gain: 0.35, pan: 0.4 - i * 0.25 }); whoosh(s, { at: 0.05, dur: 0.4, gain: 0.25 }) },
    slipOffer: s => { whoosh(s, { dur: 0.5, gain: 0.18 }); bell(s, M.B4, { at: 0.3, gain: 0.12, dur: 1 }) },
    slipYes: s => { whoosh(s, { dur: 0.7, gain: 0.4 }); engine(s, { at: 0.1, dur: 0.6, from: 90, to: 132, gain: 0.3 }) },
    slipNo: s => clunk(s, { gain: 0.4 }),
    draw: s => { for (let i = 0; i < 7; i++) flick(s, { at: i * 0.05, gain: 0.3, pan: -0.3 + (i % 3) * 0.3 }); slap(s, { at: 0.4, gain: 0.45 }) },

    // ── the replay: every phone, every car ──
    rev: s => engine(s, { dur: 0.7, from: 55, to: 110, gain: 0.4, rasp: 0.35 }),
    // a car going by: the note drops as it passes, left to right
    pass: s => engine(s, { dur: 0.95, from: 128, to: 86, gain: 0.32, pan: -0.8, panTo: 0.8, attack: 0.35, release: 0.2, rasp: 0.25 }),
    brake: s => { squeal(s, { dur: 0.25, f: 1800, gain: 0.22 }); engine(s, { dur: 0.35, from: 100, to: 55, gain: 0.25, rasp: 0.1 }) },
    slipstream: s => { whoosh(s, { dur: 0.8, gain: 0.4, pan: -0.3 }); s.noise({ at: 0.1, dur: 0.6, gain: 0.05, filter: 'bandpass', freq: 600, to: 3200, q: 1.5, attack: 0.3 }) },
    flipPast: s => flick(s, { gain: 0.45 }),
    flipTurn: s => slap(s, { gain: 0.5 }),
    // "+N speed": a bell and a guitar harmonic, rising with the card (pitch option)
    speedPop: s => { bell(s, M.E5, { gain: 0.16, dur: 1 }); gtr(s, M.E4, { gain: 0.1, vel: 0.45, dur: 0.5 }) },
    corner: s => { squeal(s, { dur: 0.8, f: 1700, to: 2100, gain: 0.32, pan: -0.2, panTo: 0.3 }); engine(s, { dur: 0.6, from: 95, to: 70, gain: 0.18, rasp: 0.1 }) },
    cornerClean: s => squeal(s, { dur: 0.3, f: 2400, gain: 0.16 }),
    heatPay: s => sizzle(s, { gain: 0.45 }),
    // the shortfall: a squeal that climbs and won't stop, and a low brass sting
    spinWarn: s => { squeal(s, { dur: 1.4, f: 1600, to: 2600, gain: 0.25, wobble: 1.6 }); brass(s, M.B2 + 12, { gain: 0.22, dur: 0.6 }); brass(s, M.B2, { gain: 0.16, dur: 0.6 }) },
    heatDrain: s => { sizzle(s, { gain: 0.35 }); s.tone({ freq: s.hz(900), to: s.hz(500), type: 'sine', dur: 0.12, gain: 0.03 }) },
    // the spin out: the SPIN OUT stamp hits, the tyres scream round 600 degrees, the engine dies, gravel
    spin: s => {
      hit(s, 'kick', { gain: 0.5 })
      hit(s, 'crash', { gain: 0.3 })
      squeal(s, { at: 0.05, dur: 2.3, f: 2100, to: 1500, gain: 0.32, pan: -0.8, panTo: 0.8, wobble: 2.5 })
      engine(s, { at: 0.05, dur: 1.6, from: 115, to: 35, gain: 0.3, rasp: 0.3 })
      s.noise({ at: 0.6, dur: 1.6, gain: 0.07, filter: 'lowpass', freq: 1300, to: 500, attack: 0.2 })
    },
    stressIn: s => { slap(s, { gain: 0.45 }); s.tone({ freq: 140, type: 'triangle', dur: 0.12, gain: 0.12, attack: 0.002 }) },
    gearDrop: s => { clunk(s, { gain: 0.45 }); engine(s, { at: 0.05, dur: 0.8, from: 70, to: 45, gain: 0.25, rasp: 0.1 }) },
    // someone else crosses the line: the crowd cheers, one bell
    carHome: s => { crowd(s, { gain: 0.3, dur: 2.5, swell: true }); bell(s, M.E5, { at: 0.1, gain: 0.14, dur: 1.2 }) },

    // ── after the race ──
    raceAgain: s => {
      hit(s, 'kick', { gain: 0.5 })
      power(s, M.E2, { gain: 0.4, dur: 1 })
      engine(s, { at: 0.05, dur: 1, from: 60, to: 130, gain: 0.3 })
    },
    toLobby: s => { engine(s, { dur: 0.7, from: 80, to: 32, gain: 0.3 }); clunk(s, { at: 0.5, gain: 0.35 }) },

    // ── race moments ──
    // the start lights: five lamps at the gantry's own times over engines climbing, then lights out at 4.9 s: GO
    lights: s => {
      engine(s, { at: 0.15, dur: LIGHTS_OUT - 0.2, from: 52, to: 88, gain: 0.22, pan: -0.35, rasp: 0.25, attack: 0.4 })
      engine(s, { at: 0.3, dur: LIGHTS_OUT - 0.35, from: 54, to: 92, gain: 0.2, pan: 0.35, rasp: 0.25, attack: 0.4 })
      for (let k = 0; k < 5; k++) beep(s, 880, { at: k * LAMP_STEP, gain: 0.4, dur: k === 4 ? 0.25 : 0.12 })
      // lights out: the start horn blares, the grid launches away under it, and the grandstand roars
      const go = LIGHTS_OUT
      airHorn(s, { at: go, gain: 0.55, dur: 1.15 })
      hit(s, 'kick', { at: go, gain: 0.5 })
      power(s, M.E2, { at: go + 0.05, gain: 0.32, dur: 1.2 })
      engine(s, { at: go + 0.08, dur: 1.6, from: 60, to: 160, gain: 0.36, pan: -0.45, panTo: -0.15, rasp: 0.45 })
      engine(s, { at: go + 0.14, dur: 1.5, from: 62, to: 150, gain: 0.3, pan: 0.45, panTo: 0.15, rasp: 0.45 })
      crowd(s, { at: go + 0.3, gain: 0.3, dur: 3, swell: true })
    },
    // the short start (reduced motion, or the lights cut short): only lights out
    go1: s => {
      airHorn(s, { gain: 0.55, dur: 1.15 })
      hit(s, 'kick', { gain: 0.5 })
      power(s, M.E2, { at: 0.05, gain: 0.32, dur: 1.2 })
      engine(s, { at: 0.08, dur: 1.6, from: 60, to: 160, gain: 0.36, pan: -0.4, rasp: 0.45 })
      crowd(s, { at: 0.3, gain: 0.25, dur: 2.5, swell: true })
    },
    lap: s => {
      crowd(s, { gain: 0.3, dur: 2.5, swell: true })
      power(s, M.A2, { gain: 0.32, dur: 0.4 })
      power(s, M.E2, { at: 0.35, gain: 0.36, dur: 1 })
      hit(s, 'kick', { at: 0.35, gain: 0.4 })
    },
    // the last-lap bell: rung four times, the crowd roaring, a brass riff up to E
    finalLap: s => {
      for (let i = 0; i < 4; i++) bell(s, M.E5, { at: i * 0.18, gain: 0.26 - i * 0.02, dur: 1.4 })
      crowd(s, { at: 0.1, gain: 0.5, dur: 3.5, swell: true })
      hit(s, 'kick', { at: 0.75, gain: 0.45 }); hit(s, 'snare', { at: 0.95, gain: 0.35 }); hit(s, 'crash', { at: 1.15, gain: 0.3 })
      brass(s, M.B4, { at: 0.75, gain: 0.3, dur: 0.18 })
      brass(s, M.D5, { at: 0.95, gain: 0.3, dur: 0.18 })
      brassChord(s, [M.E4, M.B4, M.E5], { at: 1.15, gain: 0.45, dur: 1.2 })
      power(s, M.E2, { at: 1.15, gain: 0.35, dur: 1.2 })
    },
    // your car takes the chequered flag
    finish: s => {
      crowd(s, { gain: 0.6, dur: 4, swell: true })
      hit(s, 'whistle', { gain: 0.25 })
      hit(s, 'kick', { at: 0.1, gain: 0.5 }); hit(s, 'crash', { at: 0.1, gain: 0.35 })
      power(s, M.E2, { at: 0.1, gain: 0.4, dur: 1.4 })
      ;[M.E5, M.Gs5, M.B5].forEach((m, i) => brass(s, m, { at: 0.1 + i * 0.14, gain: 0.3, dur: 0.2 }))
      brassChord(s, [M.Gs4, M.B4, M.E5], { at: 0.52, gain: 0.48, dur: 1.4 })
    },
    // the podium: plinths, then the winner's fanfare in E with the grandstand
    podiumWin: s => {
      plinths(s, 1)
      const at = PLINTH_FIRST + 2 * PLINTH_STEP + 0.2
      hit(s, 'crash', { at, gain: 0.35 }); hit(s, 'kick', { at, gain: 0.5 })
      power(s, M.E2, { at, gain: 0.4, dur: 1.6 })
      ;[M.B4, M.E5, M.Gs5].forEach((m, i) => brass(s, m, { at: at + i * 0.16, gain: 0.3, dur: 0.22 }))
      brassChord(s, [M.E4, M.Gs4, M.B4, M.E5], { at: at + 0.5, gain: 0.52, dur: 1.8 })
      hit(s, 'snare', { at: at + 0.32, gain: 0.3 })
      crowd(s, { at: at + 0.1, gain: 0.5, dur: 4, swell: true })
    },
    // second or third: the plinths, a fanfare a step smaller, applause
    podiumPlace: s => {
      plinths(s, 0.9)
      const at = PLINTH_FIRST + 2 * PLINTH_STEP + 0.2
      hit(s, 'kick', { at, gain: 0.45 })
      power(s, M.A2, { at, gain: 0.32, dur: 0.6 })
      power(s, M.E2, { at: at + 0.4, gain: 0.36, dur: 1.4 })
      brassChord(s, [M.B3, M.E4, M.B4], { at: at + 0.4, gain: 0.42, dur: 1.4 })
      crowd(s, { at: at + 0.1, gain: 0.4, dur: 3.5, swell: true })
    },
    // off the podium, or watching: warm applause and the guitar resolving A to E. No triumph, no fail.
    podiumOut: s => {
      plinths(s, 0.7)
      const at = PLINTH_FIRST + 2 * PLINTH_STEP + 0.2
      crowd(s, { at, gain: 0.35, dur: 3.5, swell: true })
      power(s, M.A2, { at: at + 0.1, gain: 0.28, dur: 0.6 })
      power(s, M.E2, { at: at + 0.55, gain: 0.3, dur: 1.4 })
      pa(s, { at: at + 2.2, gain: 0.25, words: 6 })
    },
  },
  haptic: {
    tap: 'tap', back: 'tap', cardUp: 'select', shiftUp: 'select', shiftDown: 'select', trackPick: 'select', draftTake: 'select',
    lockIn: 'confirm', go: 'confirm', startRace: 'confirm', yourTurn: 'turn', draftTurn: 'turn', boost: 'impact', stall: 'fail',
    nope: 'fail', engineEmpty: 'alert', finish: 'success', podiumWin: 'success',
  },
  categories: {
    ...Object.fromEntries(HEAT_UI_CUES.map(c => [c, 'ui'])),
    ...Object.fromEntries(HEAT_PLAY_CUES.map(c => [c, 'play'])),
    ...Object.fromEntries(HEAT_SCORE_CUES.map(c => [c, 'score'])),
  },
  ambience: { trackside: tracksideBed },
}

export default heatPack
