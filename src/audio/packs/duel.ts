// 7 Wonders Duel: the Nile. Strings are plucked lyre, harp and oud (a real string model), the breath is a ney, the skins are
// frame drums and darbukas, the metal is bronze and sistrum. Everything sits in a stone hall (the room reverb) and an
// echo. D Phrygian dominant throughout. Each Wonder and each moment is its own short score, written to its scene.
// Nothing depends on hidden information.

import type { SoundCategory, SoundPack } from '../types'
import type { Synth } from '../synth'
import { DUEL_BEAT_CUES, DUEL_MOMENT_CUES, DUEL_SHOW_CUES, DUEL_UI_CUES, DUEL_WONDER_IDS } from '../derive/duelCues'
import { music, WOL } from './duelMusic'
import { chisel, choir, deg, drums, harp, lyre, phrase, rnd, sparkles } from './duelKit'
import { SCENES } from './duelScenes'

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

export const duelPack: SoundPack = {
  id: 'duel',
  space: 0.32,
  banks: [WOL],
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

    // ── the moments and the twelve Wonders: composed scores on recorded instruments (duelScenes.ts) ──
    ...SCENES,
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
    // The Nile's background music (duelMusic.ts): `nile`, the one the game plays, is the piece 'stars' (the user's pick); the others play one piece each for the lab.
    nile: music('stars'),
    dusk: music('dusk'),
    oasis: music('oasis'),
    stars: music('stars'),
    voyage: music('voyage'),
  },
}

// Levels: the small ticks are lifted and the scores pulled down, so a tap is heard and a cinematic does not swamp it
// (measured offline: ticks sat 15 to 20 dB under the moments).
const SOFT: string[] = ['tap', 'cardClose', 'lift', 'back', 'skip', 'copy', 'select', 'unselect', 'rise', 'coinBump', 'dealTile', 'deckTap', 'countRow', 'cardRise', 'cardLand', 'cardFly', 'flip', 'tab', 'cardOpen', 'read', 'copied', 'pairChoose', 'plateLand', 'reflow']
const trim: Record<string, number> = {}
for (const n of [...DUEL_UI_CUES, ...DUEL_BEAT_CUES, ...DUEL_SHOW_CUES]) trim[n] = SOFT.includes(n) ? 3 : 1.4
for (const n of [...DUEL_MOMENT_CUES, ...DUEL_WONDER_IDS.map(id => 'wonder:' + id)]) trim[n] = 0.5
trim.eighth = 0.32
trim['wonder:pyramids'] = 0.4; trim['wonder:zeus'] = 0.42; trim.warLose = 0.42; trim.coinLoss = 0.42
for (const n of ['pairSting', 'sciLose', 'wonder:library', 'wonder:artemis']) trim[n] = 0.6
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
