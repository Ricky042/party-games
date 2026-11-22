// 7 Wonders Duel: the Nile. Strings are plucked lyre, harp and oud (a real string model), the breath is a ney, the skins are
// frame drums and darbukas, the metal is bronze and sistrum. Everything sits in a stone hall (the room reverb) and an
// echo. D Phrygian dominant throughout. Each Wonder and each moment is its own short score, written to its scene.
// Nothing depends on hidden information.

import type { SoundCategory, SoundPack } from '../types'
import type { Synth } from '../synth'
import { DUEL_BEAT_CUES, DUEL_MOMENT_CUES, DUEL_SHOW_CUES, DUEL_UI_CUES, DUEL_WONDER_IDS } from '../derive/duelCues'
import { bed, chisel, choir, crowd, deg, drips, drums, gulls, harp, hooves, lyre, march, oud, owl, phrase, rain, rnd, sand, sparkles, surf, thunder, wind } from './duelKit'

const clink = (s: Synth, at = 0, f = 2600, g = 0.08) => {
  s.tone({ freq: f * s.vary(0.05), type: 'sine', dur: 0.16, gain: g, at, attack: 0.001, wet: 0.35, pan: rnd(-0.3, 0.3) })
  s.tone({ freq: f * 1.52 * s.vary(0.05), type: 'sine', dur: 0.1, gain: g * 0.55, at: at + 0.01, attack: 0.001, wet: 0.35 })
}
const whoosh = (s: Synth, from: number, to: number, dur: number, g = 0.06, at = 0) =>
  s.tone({ freq: from * 0.3, to: to * 0.3, type: 'sine', dur, gain: g * 0.7, at, attack: dur * 0.4, wet: 0.5 })
const coinRain = (s: Synth, at: number, n: number, span: number, g = 0.07) => { for (let i = 0; i < n; i++) clink(s, at + (i / n) * span + rnd(0, 0.05), rnd(1800, 3200), g) }
/** A paper-and-papyrus rustle. */
const rustle = (s: Synth, at = 0, g = 0.05) => { s.tone({ freq: 880, to: 700, type: 'sine', dur: 0.12, gain: g * 0.8, at, attack: 0.01, wet: 0.3 }) }
/** A stone block set down. */
const block = (s: Synth, at = 0, g = 0.3) => { s.drum({ at, freq: 70, gain: g, dur: 0.5 }); s.noise({ at, dur: 0.08, gain: g * 0.3, filter: 'lowpass', freq: 900 }) }
const crackle = (s: Synth, at: number, dur: number, g = 0.05) => { for (let i = 0; i < dur * 2; i++) s.tone({ freq: rnd(900, 1600), to: 500, type: 'sine', dur: 0.12, gain: g * Math.random(), at: at + Math.random() * dur, attack: 0.002, pan: rnd(-0.8, 0.8), wet: 0.5 }) }

export const duelPack: SoundPack = {
  id: 'duel',
  space: 0.32,
  cues: {
    // ── taps, tabs, sheets: every small action ─────────────────────────────────────────────
    tap: s => { s.drum({ skin: 'tek', freq: 330, gain: 0.13, dur: 0.08 }); s.string(deg(7) * s.vary(0.01), { gain: 0.06, dur: 0.35, bright: 0.8 }) },
    tab: s => { whoosh(s, 500, 1800, 0.14, 0.05); s.flute(deg(4) * 2, { dur: 0.22, gain: 0.07, breath: 0.4 }); s.drum({ skin: 'tek', freq: 260, gain: 0.1 }) },
    sheetOpen: s => { rustle(s, 0, 0.07); whoosh(s, 400, 2200, 0.22, 0.05); harp(s, [4, 7, 9], 0.08, 0.06, 0.08) },
    sheetClose: s => { whoosh(s, 2000, 350, 0.2, 0.05); harp(s, [9, 7, 4], 0, 0.05, 0.06); block(s, 0.16, 0.08) },
    cardOpen: s => { whoosh(s, 500, 1900, 0.22, 0.05); s.string(deg(11), { gain: 0.09, dur: 1, bright: 0.7 }); s.rattle({ at: 0.08, dur: 0.2, count: 4, gain: 0.04 }) },
    cardClose: s => { whoosh(s, 1700, 400, 0.18, 0.05); s.string(deg(7), { gain: 0.07, dur: 0.6, bright: 0.5 }) },
    lift: s => { whoosh(s, 450, 1800, 0.2, 0.05); s.string(deg(9), { gain: 0.1, dur: 1, bright: 0.7 }); s.rattle({ at: 0.06, dur: 0.18, count: 3, gain: 0.035 }) },
    back: s => { whoosh(s, 1600, 380, 0.16, 0.05); s.string(deg(4), { gain: 0.08, dur: 0.5, bright: 0.5 }) },
    read: s => { s.bell(deg(11), { gain: 0.07, dur: 1 }); rustle(s, 0, 0.05); s.string(deg(9), { at: 0.06, gain: 0.07, dur: 0.7, bright: 0.6 }) },
    menuOpen: s => { s.gong(deg(-7), { gain: 0.08, dur: 1.6 }); harp(s, [0, 4, 7], 0.1, 0.07, 0.07) },
    menuClose: s => { harp(s, [7, 4, 0], 0, 0.06, 0.06); block(s, 0.16, 0.07) },
    cityOpen: s => { s.horn(deg(-3), { dur: 0.7, gain: 0.08 }); s.drum({ at: 0.04, freq: 80, gain: 0.22 }); whoosh(s, 300, 1400, 0.3, 0.05) },
    cityClose: s => { whoosh(s, 1400, 300, 0.25, 0.05); s.drum({ freq: 90, gain: 0.16 }) },
    skip: s => { rustle(s, 0, 0.06); whoosh(s, 1000, 4000, 0.12, 0.05); s.drum({ skin: 'slap', gain: 0.1 }) },
    copy: s => { clink(s, 0, 2600, 0.09); clink(s, 0.07, 3100, 0.08) },
    copied: s => { s.bell(deg(11), { gain: 0.06, dur: 0.8 }); clink(s, 0.05, 3400, 0.06) },
    select: s => { s.string(deg(7), { gain: 0.1, dur: 0.9, bright: 0.6 }); s.drum({ skin: 'tek', freq: 300, gain: 0.07 }) },
    unselect: s => { s.string(deg(4), { gain: 0.08, dur: 0.6, bright: 0.4 }) },
    confirm: s => { s.drum({ freq: 85, gain: 0.3 }); s.bell(deg(7), { at: 0.04, gain: 0.1, dur: 1.2 }); harp(s, [7, 11], 0.08, 0.07, 0.09) },
    build: s => { block(s, 0, 0.32); chisel(s, 0.1, 3, 0.07, 0.1); harp(s, [0, 4, 7, 11], 0.2, 0.06, 0.1); s.bell(deg(7), { at: 0.28, gain: 0.08, dur: 1.4 }) },
    discardPress: s => { rustle(s, 0, 0.08); whoosh(s, 2400, 250, 0.26, 0.06); coinRain(s, 0.12, 4, 0.25, 0.06); block(s, 0.34, 0.1) },
    wonderPick: s => { harp(s, [0, 2, 4, 7, 9], 0, 0.06, 0.1); s.gong(deg(0), { at: 0.28, gain: 0.07, dur: 1.8 }) },
    startGame: s => { s.horn(deg(0), { dur: 1.2, gain: 0.12 }); s.horn(deg(4), { at: 0.5, dur: 1.2, gain: 0.1 }); drums(s, 'D.D.tDtD', 0, 0.14, 0.3); s.gong(deg(-7), { at: 1.1, gain: 0.1, dur: 2 }) },
    join: s => { lyre(s, deg(4), 0, 0.12); lyre(s, deg(7), 0.12, 0.12); s.bell(deg(11), { at: 0.2, gain: 0.05, dur: 0.9 }) },
    leave: s => { lyre(s, deg(7), 0, 0.1); lyre(s, deg(4), 0.12, 0.1); lyre(s, deg(0), 0.24, 0.1) },
    error: s => { s.horn(deg(-6), { dur: 0.4, gain: 0.09 }); s.horn(deg(-5), { at: 0.12, dur: 0.4, gain: 0.08 }); s.drum({ freq: 65, gain: 0.2 }) },
    yourTurn: s => { lyre(s, deg(4), 0, 0.17); lyre(s, deg(7), 0.12, 0.17); lyre(s, deg(11), 0.26, 0.17); s.bell(deg(7), { at: 0.28, gain: 0.07, dur: 1.4 }); s.drum({ freq: 90, gain: 0.14 }) },
    draftPick: s => { block(s, 0, 0.3); harp(s, [0, 2, 4, 7, 9, 11], 0.06, 0.05, 0.1); s.bell(deg(11), { at: 0.35, gain: 0.07, dur: 1.2 }) },

    // ── the table's own beats ───────────────────────────────────────────────────────────────
    flip: s => { rustle(s, 0, 0.07); s.drum({ skin: 'tek', freq: 280, gain: 0.1, at: 0.04 }); s.string(deg(9 + ((Math.random() * 3) | 0)), { at: 0.05, gain: 0.05, dur: 0.5, bright: 0.7 }) },
    rise: s => { whoosh(s, 350, 1500, 0.2, 0.05); s.string(deg(4 + ((Math.random() * 3) | 0)), { gain: 0.06, dur: 0.7, bright: 0.6 }) },
    reflow: s => { s.noise({ dur: 0.28, gain: 0.06, filter: 'lowpass', freq: 700, to: 300, attack: 0.05 }); s.drum({ freq: 60, gain: 0.1, at: 0.22 }) },
    coinBump: s => { clink(s, 0, 2700, 0.09); clink(s, 0.06, 3200, 0.07) },
    dealTile: s => { s.drum({ skin: 'tek', freq: rnd(280, 400), gain: 0.07, dur: 0.06 }); s.string(deg(7 + ((Math.random() * 5) | 0)), { gain: 0.035, dur: 0.3, bright: 0.8 }) },
    dealRow: s => { harp(s, [0, 2, 4, 5, 7, 9, 11, 12], 0, 0.05, 0.08); s.rattle({ dur: 0.4, count: 7, gain: 0.04 }) },
    deckTap: s => { s.drum({ freq: 150, gain: 0.2, dur: 0.18 }); rustle(s, 0.02, 0.06); s.string(deg(0), { gain: 0.07, dur: 0.6, bright: 0.3 }) },
    announce: s => { s.bell(deg(7), { gain: 0.1, dur: 1.6 }); phrase(s, [[7, 0.18], [9, 0.18], [11, 0.4]], 0.08, 0.1) },
    plateLand: s => { s.gong(deg(0) * 2, { gain: 0.04, dur: 1.2 }); s.rattle({ dur: 0.25, count: 5, gain: 0.04 }) },
    tokenFly: s => { whoosh(s, 500, 3000, 0.5, 0.06); s.rattle({ dur: 0.5, count: 9, gain: 0.04 }); s.string(deg(11), { at: 0.45, gain: 0.08, dur: 0.8, bright: 0.7 }) },
    tokenRing: s => { s.bell(deg(11), { gain: 0.09, dur: 1.4 }); s.bell(deg(14), { at: 0.1, gain: 0.06, dur: 1.2 }) },
    ageStart: s => { s.horn(deg(0), { dur: 2, gain: 0.1 }); choir(s, [0, 4, 7], 0, 2.4, 0.1); s.gong(deg(-7), { gain: 0.08, dur: 2.5 }) },
    countRow: s => { s.drum({ skin: 'tek', freq: 320, gain: 0.08, dur: 0.07 }); s.string(deg(7 + ((Math.random() * 4) | 0)), { gain: 0.06, dur: 0.4, bright: 0.7 }); clink(s, 0.03, 3000, 0.04) },
    winPanel: s => { choir(s, [0, 4, 7], 0, 2.2, 0.1); harp(s, [0, 4, 7, 11], 0.05, 0.08, 0.1); s.bell(deg(7), { at: 0.2, gain: 0.08, dur: 1.8 }) },
    pairChoose: s => { s.string(deg(9), { gain: 0.1, dur: 0.9, bright: 0.65 }); s.bell(deg(14), { at: 0.04, gain: 0.05, dur: 0.8 }) },
    pillar: s => { harp(s, [4, 7, 9], 0, 0.07, 0.08); s.rattle({ at: 0.1, dur: 0.3, count: 6, gain: 0.04 }); s.pad([deg(7), deg(11)], { dur: 0.9, gain: 0.05, wet: 0.7 }) },
    pillarPair: s => { s.rattle({ dur: 0.4, count: 10, gain: 0.05 }); s.bell(deg(11), { at: 0.1, gain: 0.08, dur: 1.4 }); s.bell(deg(14), { at: 0.22, gain: 0.06, dur: 1.2 }) },
    warTrail: s => { drums(s, 'D.D.D.D', 0, 0.12, 0.16, 80); whoosh(s, 300, 900, 0.7, 0.04) },
    tokenLift: s => { s.metal(deg(7) * 2, { dur: 0.9, gain: 0.08 }); whoosh(s, 600, 2500, 0.3, 0.05) },

    // ── a card's take show ──────────────────────────────────────────────────────────────────
    cardRise: s => { whoosh(s, 300, 1400, 0.32, 0.06); s.string(deg(4), { gain: 0.08, dur: 1, bright: 0.5 }) },
    cardFly: s => { whoosh(s, 700, 2800, 0.34, 0.07); s.rattle({ dur: 0.3, count: 5, gain: 0.03 }) },
    cardLand: s => { s.drum({ freq: 110, gain: 0.2, dur: 0.2 }); s.string(deg(7), { gain: 0.07, dur: 0.6, bright: 0.5 }) },
    discard: s => { rustle(s, 0, 0.08); whoosh(s, 2400, 250, 0.3, 0.06); block(s, 0.24, 0.12) },
    wood: s => { s.drum({ skin: 'tek', freq: 210, gain: 0.3, dur: 0.12 }); s.drum({ skin: 'tek', freq: 170, gain: 0.2, at: 0.07 }); s.tone({ freq: 150, to: 95, type: 'triangle', dur: 0.2, gain: 0.14 }); s.noise({ at: 0.14, dur: 0.1, gain: 0.05, filter: 'bandpass', freq: 1500, q: 1 }) },
    stone: s => { block(s, 0, 0.34); s.noise({ at: 0.1, dur: 0.15, gain: 0.06, filter: 'lowpass', freq: 600 }); chisel(s, 0.2, 2, 0.1, 0.08) },
    clay: s => { s.drum({ freq: 190, gain: 0.26, dur: 0.18 }); s.tone({ freq: 330, to: 230, type: 'sine', dur: 0.2, gain: 0.1, at: 0.02, wet: 0.4 }); s.noise({ dur: 0.05, gain: 0.05, filter: 'bandpass', freq: 1800 }) },
    glass: s => { s.bell(deg(14), { gain: 0.1, dur: 1.6 }); s.bell(deg(11), { at: 0.06, gain: 0.07, dur: 1.4 }); s.rattle({ at: 0.04, dur: 0.15, count: 4, gain: 0.04, freq: 5500 }) },
    papyrus: s => { rustle(s, 0, 0.1); rustle(s, 0.1, 0.08); whoosh(s, 3500, 1200, 0.22, 0.05); s.string(deg(9), { at: 0.15, gain: 0.05, dur: 0.5, bright: 0.8 }) },
    coins: s => { coinRain(s, 0, 5, 0.3, 0.09); s.string(deg(11), { at: 0.1, gain: 0.05, dur: 0.6, bright: 0.8 }) },
    vp: s => { harp(s, [7, 9, 11, 14], 0, 0.07, 0.11); s.bell(deg(14), { at: 0.2, gain: 0.07, dur: 1.6 }); clink(s, 0.22, 3200, 0.05) },
    shield: s => { s.metal(deg(0), { dur: 1.2, gain: 0.16, partials: [[1, 1], [2.3, 0.6], [3.7, 0.4], [5.1, 0.25]] }); s.drum({ freq: 85, gain: 0.3 }); s.noise({ dur: 0.08, gain: 0.08, filter: 'highpass', freq: 3500 }) },
    warTab: s => { drums(s, 'D.D.D', 0, 0.15, 0.34, 80); s.horn(deg(-7), { at: 0.1, dur: 0.9, gain: 0.07 }) },
    pawnStep: s => { s.drum({ freq: 80 * s.vary(0.04), gain: 0.34 }); s.drum({ skin: 'tek', freq: 240, gain: 0.1, at: 0.13 }); s.noise({ dur: 0.1, gain: 0.05, filter: 'lowpass', freq: 400, at: 0.01 }) },
    tokenLoss: s => { s.metal(deg(7), { dur: 0.8, gain: 0.1 }); coinRain(s, 0.15, 7, 0.45, 0.07); s.horn(deg(-6), { at: 0.2, dur: 0.8, gain: 0.07 }) },
    scienceTab: s => { s.rattle({ dur: 0.45, count: 10, gain: 0.05 }); choir(s, [4, 9], 0, 0.9, 0.07); s.bell(deg(14), { at: 0.2, gain: 0.05, dur: 1 }) },
    scienceLand: s => { harp(s, [9, 11, 14, 16], 0, 0.07, 0.11); s.bell(deg(16), { at: 0.2, gain: 0.08, dur: 1.5 }); sparkles(s, 0.2, 4, 0.5, 0.05) },
    wonderTile: s => { block(s, 0, 0.2); harp(s, [0, 2, 4, 7, 9, 11], 0.05, 0.06, 0.1); s.rattle({ at: 0.1, dur: 0.4, count: 8, gain: 0.04 }) },
    wonderSwell: s => { choir(s, [0, 4, 7, 11], 0, 1.5, 0.14); s.rattle({ at: 0.6, dur: 0.5, count: 12, gain: 0.05 }); s.horn(deg(0), { at: 0.4, dur: 1.2, gain: 0.09 }); s.gong(deg(-7), { at: 0.9, gain: 0.1, dur: 2 }) },

    // ── the moments (each ~6 s, composed to its scene) ──────────────────────────────────────
    // Age I: Nile dawn, a pyramid's first courses, workers on the ramp, a barge with stone
    ageDawn: s => { choir(s, [0, 7], 0, 5, 0.1, 0.25); phrase(s, [[4, 0.7], [7, 0.5], [9, 0.5], [11, 1.2]], 0.5, 0.12); chisel(s, 1.2, 8, 0.4, 0.07); block(s, 2, 0.14); block(s, 3.6, 0.14); surf(s, 0, 5, 0.04); gulls(s, 2.4, 3, 0.03); lyre(s, deg(7), 3.8, 0.1); lyre(s, deg(11), 4.3, 0.1) },
    // Age II: harbour at noon, triremes, cranes, a market
    ageDay: s => { drums(s, 'D.tt.D.tD.t.tD.', 0, 0.2, 0.22, 95); oud(s, deg(7), 0.2, 0.16); oud(s, deg(9), 0.6, 0.15); oud(s, deg(11), 1, 0.15); oud(s, deg(9), 1.4, 0.14); oud(s, deg(7), 1.8, 0.15); s.rattle({ dur: 3, count: 14, gain: 0.04 }); gulls(s, 0.5, 4, 0.04); crowd(s, 0.4, 4.5, 0.04); harp(s, [7, 9, 11, 14, 11, 9, 7], 3, 0.18, 0.1); surf(s, 0, 5.5, 0.03) },
    // Age III: a great city at dusk, lanterns strung between roofs and rising
    ageDusk: s => { choir(s, [0, 4, 7], 0, 6, 0.1, 0.2); oud(s, deg(4), 0.4, 0.15); oud(s, deg(0), 1.4, 0.15); oud(s, deg(-3), 2.4, 0.16); sparkles(s, 1.5, 9, 4, 0.06, 14); s.gong(deg(-7), { gain: 0.08, dur: 4 }); wind(s, 0, 6, 0.03); s.flute(deg(7), { at: 3.4, dur: 2.2, gain: 0.1, wet: 0.7 }) },
    // war won: the wall is down, the banner planted, the army cheering under embers
    warWin: s => { drums(s, 'D.DDD.D.DDt.', 0, 0.13, 0.4, 75); s.horn(deg(0), { at: 0.5, dur: 1.2, gain: 0.14 }); s.horn(deg(4), { at: 1, dur: 1.2, gain: 0.12 }); s.horn(deg(7), { at: 1.5, dur: 2.2, gain: 0.14 }); s.gong(deg(-7), { at: 1.5, gain: 0.14, dur: 3.5 }); crowd(s, 1.8, 4, 0.09); crackle(s, 1.5, 3.5, 0.04); choir(s, [0, 4, 7], 2, 4, 0.12); coinRain(s, 4, 8, 1.4, 0.06) },
    // war lost: the wall burns under a blood moon, arrows fall, a tower topples
    warLose: s => { s.horn(deg(-7), { dur: 3, gain: 0.14 }); drums(s, 'D...D.D.....D', 0, 0.3, 0.3, 60); crackle(s, 0.3, 5, 0.07); bed(s, { filter: 'lowpass', freq: 220, gain: 0.16, at: 1.4, dur: 3, wet: 0.5 }); block(s, 1.6, 0.4); for (let i = 0; i < 8; i++) s.noise({ at: 0.5 + i * 0.16, dur: 0.2, gain: 0.04, filter: 'bandpass', freq: 3000, to: 900 }); s.run([deg(4), deg(1), deg(0), deg(-3)].map(f => f), 0.7, { type: 'triangle', dur: 1.6, gain: 0.1, at: 2.2, wet: 0.6 }); wind(s, 2, 4, 0.05) },
    // science won: an observatory, six symbols orbiting a new star
    sciWin: s => { choir(s, [0, 4, 9], 0, 6, 0.1, 0.5); for (let i = 0; i < 6; i++) s.bell(deg(11 + (i % 4)), { at: 0.5 + i * 0.5, gain: 0.08, dur: 1.5, pan: Math.sin(i) * 0.8, wet: 0.6 }); harp(s, [0, 2, 4, 7, 9, 11, 14, 16], 0.2, 0.14, 0.1); s.rattle({ at: 3, dur: 2, count: 20, gain: 0.05 }); s.bell(deg(21), { at: 3.4, gain: 0.12, dur: 3 }); s.flute(deg(14), { at: 3.4, dur: 2.4, gain: 0.1, wet: 0.7 }) },
    // science lost: the rival's cold light in the great library
    sciLose: s => { s.pad([deg(-7), deg(-6)], { dur: 6, gain: 0.12, attack: 2.5, bright: 0.2, wet: 0.8 }); for (let i = 0; i < 6; i++) s.bell(deg(14 + ((i * 2) % 5)), { at: 0.4 + i * 0.7, gain: 0.05, dur: 2, pan: Math.cos(i) * 0.9, wet: 0.8 }); phrase(s, [[11, 0.8], [9, 0.8], [7, 0.8], [4, 1.6]], 1, 0.1); wind(s, 0, 6, 0.04) },
    // civilian win: a thriving city crowned with a wreath
    civWin: s => { s.horn(deg(0), { dur: 1.4, gain: 0.12 }); s.horn(deg(7), { at: 0.6, dur: 2.4, gain: 0.13 }); harp(s, [0, 4, 7, 11, 14, 11, 7], 0.3, 0.16, 0.12); choir(s, [0, 4, 7, 11], 0.8, 5.2, 0.13); s.bell(deg(7), { at: 0.8, gain: 0.1, dur: 3 }); coinRain(s, 1.6, 14, 3, 0.06); crowd(s, 1.5, 4, 0.05); drums(s, 'D.tD.t', 2, 0.18, 0.18) },
    // civilian loss: the rival's silver wreath in the rain
    civLose: s => { rain(s, 0, 6.5, 0.07); oud(s, deg(7), 0.3, 0.15); oud(s, deg(5), 1.2, 0.15); oud(s, deg(4), 2.1, 0.15); oud(s, deg(0), 3, 0.17); choir(s, [0, 4], 1, 5, 0.1, 0.15); s.flute(deg(4), { at: 3.6, dur: 2.4, gain: 0.1, wet: 0.7 }); thunder(s, 4.6, 0.1, 2) },
    // a science pair: aurora over a frozen lake, two quills meet, the tokens wake as stars
    pairSting: s => { choir(s, [4, 9, 11], 0, 5, 0.1, 0.6); s.string(deg(7), { at: 0.5, gain: 0.14, dur: 1.5, pan: -0.6 }); s.string(deg(7) * 1.003, { at: 0.9, gain: 0.14, dur: 1.5, pan: 0.6 }); s.bell(deg(14), { at: 1.2, gain: 0.1, dur: 2.4 }); sparkles(s, 1.5, 8, 3, 0.07, 14); s.rattle({ at: 1.3, dur: 1.2, count: 12, gain: 0.05 }) },
    // a progress token: a mason's yard, the arch closing on its keystone
    tokenSting: s => { chisel(s, 0, 10, 0.26, 0.12); harp(s, [0, 2, 4], 1.2, 0.5, 0.1); block(s, 2.9, 0.4); s.gong(deg(0), { at: 2.9, gain: 0.12, dur: 3 }); s.bell(deg(14), { at: 3, gain: 0.1, dur: 2.4 }); choir(s, [0, 4, 7], 3, 3, 0.11) },
    // another turn: the hourglass runs, a ring of arrows turns, a colonnade throws long shadows
    again: s => { sand(s, 0, 2.6, 0.05); for (let i = 0; i < 8; i++) s.drum({ skin: 'tek', freq: 260 + i * 12, gain: 0.07, at: 0.2 + i * 0.3 }); harp(s, [0, 2, 4, 7, 9, 11, 14], 0.4, 0.3, 0.1); s.bell(deg(14), { at: 2.7, gain: 0.1, dur: 2 }); s.flute(deg(9), { at: 2.7, dur: 2, gain: 0.09, wet: 0.7 }) },
    // coins lost: a fortress gives up its chests
    coinLoss: s => { block(s, 0, 0.3); block(s, 0.5, 0.3); s.horn(deg(-6), { at: 0.2, dur: 1.5, gain: 0.1 }); drums(s, 'D.D...D', 0.2, 0.25, 0.22); coinRain(s, 0.9, 22, 3, 0.08); s.run([deg(4), deg(1), deg(0)], 0.5, { type: 'triangle', dur: 1.2, gain: 0.1, at: 3.2, wet: 0.6 }) },
    // the eighth Wonder is lost: seven stand, the eighth site crumbles under an eclipse
    eighth: s => { s.gong(deg(-7), { dur: 5, gain: 0.16 }); s.pad([deg(-7), deg(-5)], { dur: 6, gain: 0.12, attack: 2, bright: 0.15, wet: 0.8 }); for (let i = 0; i < 7; i++) s.bell(deg(11 - i), { at: 0.6 + i * 0.4, gain: 0.07, dur: 2.4, pan: (i - 3) / 4, wet: 0.7 }); bed(s, { filter: 'lowpass', freq: 200, gain: 0.14, at: 3.2, dur: 2.6, wet: 0.5 }); block(s, 3.4, 0.3); sand(s, 3.2, 3, 0.05) },

    // ── the twelve Wonders (each its own scene) ─────────────────────────────────────────────
    // Pyramids, desert dusk: monumental
    'wonder:pyramids': s => { s.pad([deg(-7), deg(0)], { dur: 6, gain: 0.12, attack: 2, bright: 0.2, wet: 0.8 }); for (let i = 0; i < 5; i++) block(s, 0.3 + i * 0.5, 0.22 + i * 0.03); s.gong(deg(-7), { at: 2.8, gain: 0.16, dur: 4 }); phrase(s, [[7, 0.9], [9, 0.5], [11, 1.4]], 3, 0.12); harp(s, [0, 4, 7, 9, 11, 14, 16, 18, 21], 3.2, 0.12, 0.1); wind(s, 0, 6, 0.03); sand(s, 0, 6, 0.03) },
    // Temple of Artemis, Ephesus at dawn: doves, white marble, torch pilgrims
    'wonder:artemis': s => { choir(s, [4, 7, 11], 0, 6, 0.1, 0.5); for (let i = 0; i < 6; i++) { s.flute(deg(14 + (i % 3)), { at: 0.4 + i * 0.7, dur: 0.5, gain: 0.06, pan: Math.sin(i) * 0.8, wet: 0.7 }); } harp(s, [7, 9, 11, 14, 11, 9], 0.6, 0.35, 0.11); drums(s, 'D...D...', 0.5, 0.4, 0.12, 100); s.bell(deg(14), { at: 2.5, gain: 0.08, dur: 3 }); sparkles(s, 2, 8, 3.5, 0.05) },
    // Hanging Gardens, Babylon at noon: terraces and falling water
    'wonder:gardens': s => { surf(s, 0, 6, 0.06); drips(s, 0, 16, 5.5, 0.08); harp(s, [4, 7, 9, 11, 9, 7, 4, 7, 11, 14], 0.3, 0.22, 0.11); s.flute(deg(14), { at: 1.5, dur: 2, gain: 0.09, wet: 0.7 }); s.flute(deg(11), { at: 3.5, dur: 2, gain: 0.09, wet: 0.7 }); choir(s, [4, 9], 1, 5, 0.08, 0.5); gulls(s, 1, 2, 0.02) },
    // Great Library, Alexandria by night: moon, owls, scrolls spiralling up
    'wonder:library': s => { owl(s, 0.4); owl(s, 3.4, 0.07); for (let i = 0; i < 10; i++) rustle(s, 0.8 + i * 0.28, 0.05); harp(s, [0, 2, 4, 5, 7, 9, 11, 12, 14, 16], 1.2, 0.2, 0.1); s.pad([deg(0), deg(5), deg(7)], { dur: 6, gain: 0.1, attack: 2, bright: 0.3, wet: 0.8 }); s.bell(deg(21), { at: 3.6, gain: 0.09, dur: 3 }); sparkles(s, 2.5, 8, 3, 0.05) },
    // Colossus, Rhodes at stormy sunrise: a bronze giant, ships between its legs
    'wonder:colossus': s => { s.gong(deg(-7), { dur: 5, gain: 0.2 }); s.gong(deg(-3), { at: 1, dur: 4, gain: 0.14 }); s.horn(deg(-7), { at: 0.3, dur: 3, gain: 0.14 }); surf(s, 0, 6.5, 0.09); thunder(s, 0.2, 0.12, 2.5); drums(s, 'D.D.D.D.', 1.8, 0.3, 0.28, 65); phrase(s, [[0, 0.8], [4, 0.8], [7, 1.6]], 3.2, 0.13); gulls(s, 3, 3, 0.03) },
    // Great Lighthouse, Pharos in a night storm: waves, rain, a beam through clouds
    'wonder:lighthouse': s => { rain(s, 0, 6.5, 0.09); surf(s, 0, 6.5, 0.12); thunder(s, 0.8, 0.22, 3); thunder(s, 4, 0.18, 2.5); for (let i = 0; i < 5; i++) s.bell(deg(7), { at: 1.2 + i * 1.1, gain: 0.07, dur: 1.4, pan: -0.4 + i * 0.2, wet: 0.6 }); s.horn(deg(-7), { at: 2.2, dur: 2.5, gain: 0.09 }); harp(s, [0, 4, 7, 11], 4.3, 0.2, 0.1) },
    // Mausoleum, Halicarnassus at twilight: a white tomb, cypress, blue petals
    'wonder:mausoleum': s => { choir(s, [0, 4, 7], 0, 6.5, 0.1, 0.15); oud(s, deg(4), 0.4, 0.15); oud(s, deg(0), 1.5, 0.15); oud(s, deg(-3), 2.6, 0.16); oud(s, deg(0), 3.7, 0.15); phrase(s, [[7, 1], [5, 1], [4, 2.2]], 1.5, 0.1); wind(s, 0, 6.5, 0.04); sparkles(s, 3, 9, 3.5, 0.045); s.gong(deg(-7), { at: 5.2, gain: 0.08, dur: 3 }) },
    // Circus Maximus, Rome in the afternoon: crowds, chariots in dust
    'wonder:circus': s => { crowd(s, 0, 6.5, 0.1); hooves(s, 0.5, 4, 0.22); s.horn(deg(0), { at: 0.2, dur: 0.8, gain: 0.12 }); s.horn(deg(4), { at: 0.9, dur: 0.8, gain: 0.12 }); s.horn(deg(7), { at: 1.6, dur: 1.4, gain: 0.13 }); for (let i = 0; i < 3; i++) s.noise({ at: 1 + i * 1.3, dur: 0.05, gain: 0.14, filter: 'highpass', freq: 4000 }); s.rattle({ at: 1, dur: 4, count: 24, gain: 0.04 }); drums(s, 'D.tD.t', 4.4, 0.13, 0.3); s.gong(deg(0), { at: 5.2, gain: 0.1, dur: 2 }) },
    // Piraeus, the harbour at noon: white houses, rowers, gulls, glittering water
    'wonder:piraeus': s => { surf(s, 0, 6.5, 0.07); gulls(s, 0.3, 8, 0.05); for (let i = 0; i < 10; i++) { s.drum({ at: 0.4 + i * 0.55, freq: 75, gain: 0.16 }); s.noise({ at: 0.5 + i * 0.55, dur: 0.25, gain: 0.04, filter: 'bandpass', freq: 1100, to: 500 }) } harp(s, [7, 9, 11, 14, 11, 9, 7, 9, 11, 14, 16], 0.5, 0.25, 0.11); s.rattle({ at: 1, dur: 5, count: 26, gain: 0.03, freq: 5500 }); oud(s, deg(7), 1.2, 0.12); oud(s, deg(11), 2.4, 0.12) },
    // Sphinx, Giza in moonlight: drifting sand, a glowing eye, a lion with a king's face
    'wonder:sphinx': s => { sand(s, 0, 6.5, 0.06); wind(s, 0, 6.5, 0.04); s.pad([deg(-7), deg(-3), deg(0)], { dur: 6.5, gain: 0.12, attack: 2.5, bright: 0.2, wet: 0.85 }); s.tone({ freq: 220, to: 880, type: 'sine', dur: 2.5, gain: 0.07, at: 1.2, attack: 1.2, wet: 0.7 }); phrase(s, [[0, 1.1], [1, 0.8], [4, 1.1], [1, 0.8], [0, 1.6]], 0.8, 0.12); s.gong(deg(-7), { at: 3.6, gain: 0.14, dur: 4 }); s.bell(deg(14), { at: 3.7, gain: 0.07, dur: 3 }) },
    // Statue of Zeus, Olympus in a thunderstorm: a god enthroned in clouds
    'wonder:zeus': s => { thunder(s, 0.1, 0.3, 3); thunder(s, 2.2, 0.28, 3); thunder(s, 4.5, 0.25, 2.5); rain(s, 0, 6.5, 0.08); choir(s, [0, 4, 7, 11], 0.6, 5.8, 0.16, 0.6); s.horn(deg(-7), { at: 0.4, dur: 3, gain: 0.14 }); s.gong(deg(-7), { at: 2.2, gain: 0.18, dur: 4 }); s.noise({ at: 2.2, dur: 0.35, gain: 0.12, filter: 'bandpass', freq: 5000, q: 0.4 }); drums(s, 'D.D.D.D.', 3.8, 0.2, 0.3, 65) },
    // Appian Way, a misty dawn on the Roman road: cypresses and a marching legion
    'wonder:appian': s => { march(s, 0.2, 7, 0.26); wind(s, 0, 6.5, 0.04); s.horn(deg(0), { at: 1, dur: 1, gain: 0.1 }); s.horn(deg(4), { at: 1.4, dur: 1, gain: 0.1 }); s.horn(deg(7), { at: 1.8, dur: 2, gain: 0.12 }); choir(s, [0, 7], 0.5, 6, 0.09, 0.2); for (let i = 0; i < 12; i++) s.noise({ at: 0.3 + i * 0.5, dur: 0.1, gain: 0.04, filter: 'lowpass', freq: 500 }); harp(s, [0, 4, 7], 4.5, 0.3, 0.1); coinRain(s, 5, 3, 0.4, 0.06) },
  },
  haptic: {
    tap: 'tap', tab: 'tap', select: 'tap', unselect: 'tap', read: 'tap', cardOpen: 'select', lift: 'select', copy: 'tap',
    confirm: 'confirm', build: 'confirm', discardPress: 'select', wonderPick: 'select', startGame: 'success', error: 'fail',
    yourTurn: 'turn', draftPick: 'impact', coinBump: 'tap', coins: 'tap', shield: 'impact', warTab: 'impact', pawnStep: 'impact', tokenLoss: 'alert',
    wonderTile: 'impact', wonderSwell: 'success', ageStart: 'impact', winPanel: 'success',
    warWin: 'success', sciWin: 'success', civWin: 'success', warLose: 'fail', sciLose: 'fail', civLose: 'fail', coinLoss: 'fail', eighth: 'fail',
    'wonder:pyramids': 'success', 'wonder:artemis': 'success', 'wonder:gardens': 'success', 'wonder:library': 'success', 'wonder:colossus': 'impact', 'wonder:lighthouse': 'impact',
    'wonder:mausoleum': 'success', 'wonder:circus': 'impact', 'wonder:piraeus': 'success', 'wonder:sphinx': 'success', 'wonder:zeus': 'impact', 'wonder:appian': 'impact',
  },
  ambience: {
    // The Nile at night: river lapping, a low drone, and now and then a far-off ney or lyre
    nile: s => {
      const stops: (() => void)[] = []
      stops.push(s.loopNoise({ filter: 'lowpass', freq: 420, q: 0.5, gain: 0.05, lfo: { rate: 0.15, depth: 0.6 }, wet: 0.5 }).stop)
      stops.push(s.loopTone({ freq: 73.4, gain: 0.03 }).stop)
      const far = window.setInterval(() => {
        if (document.hidden) return
        if (Math.random() < 0.5) s.flute(deg(4 + ((Math.random() * 5) | 0)), { dur: 2.6, gain: 0.04, wet: 0.95, pan: rnd(-0.8, 0.8) })
        else harp(s, [7, 9, 11].slice(0, 2 + ((Math.random() * 2) | 0)), 0, 0.5, 0.035, rnd(-0.6, 0.6))
      }, 16000)
      return () => { stops.forEach(f => f()); window.clearInterval(far) }
    },
  },
}

// Levels: the small ticks are lifted and the scores pulled down, so a tap is heard and a cinematic does not swamp it
// (measured offline: ticks sat 15 to 20 dB under the moments).
const SOFT: string[] = ['tap', 'cardClose', 'lift', 'back', 'skip', 'copy', 'select', 'unselect', 'rise', 'coinBump', 'dealTile', 'deckTap', 'countRow', 'cardRise', 'cardLand', 'cardFly', 'flip', 'tab', 'cardOpen', 'read', 'copied', 'pairChoose', 'plateLand', 'reflow']
const trim: Record<string, number> = {}
for (const n of [...DUEL_UI_CUES, ...DUEL_BEAT_CUES, ...DUEL_SHOW_CUES]) trim[n] = SOFT.includes(n) ? 3 : 1.4
for (const n of [...DUEL_MOMENT_CUES, ...DUEL_WONDER_IDS.map(id => 'wonder:' + id)]) trim[n] = 0.5
trim.eighth = 0.32
trim.warWin = 0.42
trim.startGame = 0.7
trim.ageStart = 0.7
trim.warTab = 0.8
duelPack.trim = trim
const categories: Record<string, SoundCategory> = {}
for (const n of DUEL_UI_CUES) categories[n] = 'ui'
for (const n of [...DUEL_BEAT_CUES, ...DUEL_SHOW_CUES]) categories[n] = 'play'
for (const n of [...DUEL_MOMENT_CUES, ...DUEL_WONDER_IDS.map(id => 'wonder:' + id)]) categories[n] = 'score'
duelPack.categories = categories
duelPack.scenes = [...DUEL_MOMENT_CUES, ...DUEL_WONDER_IDS.map(id => 'wonder:' + id)]
duelPack.name = '7 Wonders Duel'
duelPack.groups = [
  { label: 'Interface: buttons, sheets, menus', cues: DUEL_UI_CUES },
  { label: 'The table: tiles, rows, coins, tokens', cues: DUEL_BEAT_CUES },
  { label: 'Taking a card: resources, war, science', cues: DUEL_SHOW_CUES },
  { label: 'Moments: Ages and endings', cues: DUEL_MOMENT_CUES },
  { label: 'The Wonders', cues: DUEL_WONDER_IDS.map(id => 'wonder:' + id) },
]

export default duelPack
