// War of Light on recorded instruments (the bank in banks/dcWol.ts: strings, horn, woodwinds, harp, timpani, glock,
// glass, bowed vibraphone, chimes, choir). Its music is the Oath: G A B C# D in G Lydian, always over a G pedal, in three
// cells (the ascent, the sigh D C# B, the fifths G D G). Cues here replace the synthesized versions in the DC pack; until
// an instrument has loaded, its synthesized stand-in plays (sampler.ts).

import type { CueFn } from '../types'
import { chordOf, line, note, wantWholeBank } from '../sampler'
import { WOL, n } from './dcWolKit'
import { DC_WOL_COMMANDERS } from './dcWolCommanders'
import { DC_WOL_ATTACKS } from './dcWolAttack'
import { DC_WOL_VILLAIN_CUES } from './dcWolVillains'

export { WOL }

/** Start fetching War of Light's instruments (called when the set is chosen): the core first, then the rest, which the
 *  big scores (commanders, Super-Villains, the bed) use. */
export const wantWol = () => wantWholeBank(WOL)

const G2 = n('G2'), D3 = n('D3'), G3 = n('G3'), B3 = n('B3'), D4 = n('D4'), G4 = n('G4'), A4 = n('A4'), B4 = n('B4')
const Cs5 = n('C#5'), D5 = n('D5'), Fs5 = n('F#5'), G5 = n('G5'), B5 = n('B5'), D6 = n('D6'), G6 = n('G6')
const Ab2 = n('Ab2'), A3 = n('A3'), Bb3 = n('Bb3'), Cs4 = n('C#4'), E4 = n('E4'), Fs4 = n('F#4'), A5 = n('A5')
const Cs6 = n('C#6'), D7 = n('D7')
/** G Lydian upward from G3, for harp sweeps. */
const SWEEP = [G3, A3, B3, Cs4, D4, E4, Fs4, G4, A4, B4, Cs5, D5]

export const DC_WOL_SAMPLED: Record<string, CueFn> = {
  ...DC_WOL_COMMANDERS,
  ...DC_WOL_ATTACKS,
  ...DC_WOL_VILLAIN_CUES,

  /** The set's tune (the lobby toggle): a timpani roll swells into a hit as the harp sweeps up; the violins sing the Oath's
   *  ascent over held cellos and the horn's fifths; the choir and a glockenspiel light the top. About two seconds. */
  'set:wol': s => {
    note(s, WOL, 'timpRoll', G2, { dur: 0.5, attack: 0.35, vel: 0.35, gain: 0.35 })
    note(s, WOL, 'timp', G2, { at: 0.5, vel: 0.8, gain: 0.55 })
    SWEEP.forEach((m, i) => note(s, WOL, 'harp', m, { at: i * 0.036, vel: 0.45 + i * 0.03, gain: 0.3, pan: -0.3 + i * 0.05 }))
    chordOf(s, WOL, 'cellos', [G2, D3], { at: 0.48, dur: 1.3, attack: 0.08, release: 0.6, vel: 0.65, gain: 0.5 })
    note(s, WOL, 'violas', B3, { at: 0.5, dur: 1.25, attack: 0.1, release: 0.6, vel: 0.5, gain: 0.3, pan: 0.2 })
    line(s, WOL, 'horn', [[G3, 1], [D4, 3]], { at: 0.5, step: 0.3, release: 0.6, vel: 0.75, gain: 0.4, pan: -0.15 })
    line(s, WOL, 'violins', [[G4, 1], [A4, 1], [B4, 1], [Cs5, 1], [D5, 5]], { at: 0.5, step: 0.11, release: 0.7, vel: 0.8, gain: 0.5, pan: 0.1 })
    chordOf(s, WOL, 'choirAh', [G4, D5], { at: 0.62, dur: 0.9, attack: 0.35, release: 0.7, vel: 0.5, gain: 0.3 })
    note(s, WOL, 'glock', D6, { at: 1.06, vel: 0.5, gain: 0.22, pan: 0.35 })
    note(s, WOL, 'glock', G6, { at: 1.2, vel: 0.55, gain: 0.2, pan: 0.45 })
  },

  /** The Green Lantern's ring: will. The horn calls the fifths (G D G) over a timpani strike and a swelling cello G; the
   *  violins bloom into G with its Lydian sharp fourth on the struck beat; the harp and a wine glass ring above. */
  'ring:green': s => {
    line(s, WOL, 'horn', [[G3, 1], [D4, 5]], { step: 0.15, release: 0.5, vel: 0.85, gain: 0.45 })
    note(s, WOL, 'cellos', G2, { dur: 1.0, attack: 0.15, release: 0.5, vel: 0.6, gain: 0.45 })
    note(s, WOL, 'timp', G2, { at: 0.3, vel: 0.75, gain: 0.5 })
    // the fifths cell lands on G4 in the violins (the horn's range tops out below it), with B, D and the Lydian F# above
    chordOf(s, WOL, 'violins', [G4, B4, D5, Fs5], { at: 0.3, dur: 0.7, attack: 0.12, release: 0.55, vel: 0.7, gain: 0.5 })
    ;[D5, G5, B5].forEach((m, i) => note(s, WOL, 'harp', m, { at: 0.3 + i * 0.05, vel: 0.6, gain: 0.3, pan: 0.25 }))
    note(s, WOL, 'glass', Cs5, { at: 0.42, dur: 0.75, attack: 0.25, release: 0.5, vel: 0.5, gain: 0.18, pan: -0.3 })
  },

  /** Sinestro's Yellow: fear. The horn's fifths call bends to the Oath's sharp fourth instead (G to C#, a tritone) over
   *  a cello G that shivers in; the choir and a wine glass hang on the C#, so it never comes home. */
  'ring:yellow': s => {
    note(s, WOL, 'timpRoll', G2, { dur: 0.7, attack: 0.4, release: 0.4, vel: 0.3, gain: 0.3 })
    note(s, WOL, 'cellos', G2, { dur: 1.0, attack: 0.3, release: 0.5, vel: 0.55, gain: 0.4 })
    line(s, WOL, 'horn', [[G3, 1], [Cs4, 5]], { at: 0.05, step: 0.16, attack: 0.05, release: 0.5, vel: 0.7, gain: 0.38, pan: -0.15 })
    chordOf(s, WOL, 'choirOo', [G4, Cs5], { at: 0.2, dur: 0.75, attack: 0.3, release: 0.5, vel: 0.45, gain: 0.28 })
    note(s, WOL, 'glass', Cs5, { at: 0.3, dur: 0.8, attack: 0.3, release: 0.5, vel: 0.5, gain: 0.2, pan: 0.35 })
  },

  /** Atrocitus's Red: rage. The timpani pounds G faster and faster under cello stabs grinding G against A flat; the horn
   *  snarls up the Oath's ascent and breaks on B flat. */
  'ring:red': s => {
    ;[0, 0.16, 0.29, 0.39, 0.47].forEach((at, i) => note(s, WOL, 'timp', G2, { at, vel: 0.6 + i * 0.08, gain: 0.45 }))
    ;[0, 0.29, 0.47].forEach(at => chordOf(s, WOL, 'cellos', [G2, Ab2], { at, dur: 0.14, attack: 0.01, release: 0.1, vel: 0.9, gain: 0.45 }))
    line(s, WOL, 'horn', [[G3, 1], [A3, 1], [Bb3, 5]], { at: 0.47, step: 0.08, attack: 0.02, release: 0.4, vel: 0.95, gain: 0.45 })
    note(s, WOL, 'violas', Bb3, { at: 0.63, dur: 0.55, attack: 0.03, release: 0.35, vel: 0.85, gain: 0.3, pan: 0.25 })
  },

  /** Saint Walker's Blue: hope. The flute sings the whole Oath high and soft over violins holding G with its F#, and a
   *  glockenspiel answers the last note. */
  'ring:blue': s => {
    chordOf(s, WOL, 'violins', [G4, B4, D5, Fs5], { dur: 1.1, attack: 0.3, release: 0.6, vel: 0.45, gain: 0.68 })
    line(s, WOL, 'flute', [[G5, 1], [A5, 1], [B5, 1], [Cs6, 1], [D6, 4]], { at: 0.08, step: 0.11, release: 0.5, vel: 0.6, gain: 0.72, pan: 0.15 })
    note(s, WOL, 'harp', G3, { vel: 0.5, gain: 0.54, pan: -0.25 })
    note(s, WOL, 'glock', D7, { at: 0.6, vel: 0.45, gain: 0.29, pan: 0.4 })
  },

  /** Star Sapphire's Violet: love. The violins sigh down the Oath (D C# B) over a warm G in the violas and cellos, the
   *  clarinet answers a third below, and the harp rolls up through it. */
  'ring:violet': s => {
    chordOf(s, WOL, 'cellos', [G2, D3], { dur: 1.1, attack: 0.2, release: 0.6, vel: 0.5, gain: 0.38 })
    note(s, WOL, 'violas', B3, { dur: 1.1, attack: 0.25, release: 0.6, vel: 0.45, gain: 0.25 })
    ;[G3, B3, D4, Fs4, A4, D5].forEach((m, i) => note(s, WOL, 'harp', m, { at: i * 0.045, vel: 0.45, gain: 0.26, pan: -0.3 + i * 0.1 }))
    line(s, WOL, 'violins', [[D5, 2], [Cs5, 1], [B4, 5]], { at: 0.15, step: 0.13, attack: 0.08, release: 0.6, vel: 0.65, gain: 0.45, pan: 0.15 })
    line(s, WOL, 'clarinet', [[B4, 2], [A4, 1], [G4, 5]], { at: 0.15, step: 0.13, attack: 0.08, release: 0.6, vel: 0.5, gain: 0.3, pan: -0.15 })
  },

  /** Larfleeze's Orange: avarice. Pizzicato grabs up the Oath and will not stop at D (on through E, F#, G, A, B), a
   *  glockenspiel coin on every second note, the low clarinet muttering underneath. */
  'ring:orange': s => {
    const grab = [G3, A3, B3, Cs4, D4, E4, Fs4, G4, A4, B4]
    grab.forEach((m, i) => note(s, WOL, 'pizz', m, { at: i * 0.06, vel: 0.55 + i * 0.04, gain: 0.4, pan: -0.3 + i * 0.06 }))
    grab.forEach((m, i) => { if (i % 2) note(s, WOL, 'glock', m + 36, { at: i * 0.06, vel: 0.35, gain: 0.1, pan: 0.35 }) })
    line(s, WOL, 'clarinet', [[G3, 1], [A3, 1], [G3, 1], [B3, 3]], { step: 0.15, attack: 0.03, release: 0.3, vel: 0.5, gain: 0.3, pan: -0.2 })
    note(s, WOL, 'harp', G5, { at: 0.62, vel: 0.7, gain: 0.3, pan: 0.3 })
    note(s, WOL, 'glock', G6, { at: 0.64, vel: 0.6, gain: 0.18, pan: 0.4 })
  },

  /** The Indigo Tribe: compassion. The Oath slow and low on the bowed vibraphone, the choir humming the open fifth
   *  beneath, one chime as it arrives. */
  'ring:indigo': s => {
    chordOf(s, WOL, 'choirOo', [G3, D4], { dur: 1.3, attack: 0.35, release: 0.6, vel: 0.45, gain: 0.61 })
    line(s, WOL, 'vibesBowed', [[G4, 1], [A4, 1], [B4, 1], [Cs5, 1], [D5, 4]], { at: 0.05, step: 0.16, attack: 0.06, release: 0.6, vel: 0.6, gain: 0.8 })
    note(s, WOL, 'chimes', D5, { at: 0.69, vel: 0.5, gain: 0.47, pan: 0.3 })
  },

  /** The Black Lanterns: death. A chime tolls G twice over a low cello cluster (G, A flat) that swells from nothing; the
   *  choir sinks from B to B flat, the Oath's third gone dark. */
  'ring:black': s => {
    note(s, WOL, 'chimes', G4, { vel: 0.7, gain: 0.32, pan: -0.2 })
    note(s, WOL, 'chimes', G4, { at: 0.5, vel: 0.55, gain: 0.26, pan: -0.2 })
    note(s, WOL, 'timp', G2, { vel: 0.55, gain: 0.4 })
    chordOf(s, WOL, 'cellos', [G2, Ab2], { dur: 1.1, attack: 0.4, release: 0.6, vel: 0.5, gain: 0.42 })
    line(s, WOL, 'choirOo', [[B3, 3], [Bb3, 5]], { at: 0.1, step: 0.13, attack: 0.25, release: 0.6, vel: 0.45, gain: 0.3 })
  },

  /** The White Lantern: life, every light at once. The violins climb the whole Oath and on to the octave G it never
   *  reaches, over the choir's G chord and the cellos; the harp sweeps, the glockenspiel and glass ring out. */
  'ring:white': s => {
    chordOf(s, WOL, 'cellos', [G2, D3], { dur: 1.2, attack: 0.1, release: 0.7, vel: 0.55, gain: 0.4 })
    chordOf(s, WOL, 'choirAh', [G4, B4, D5], { at: 0.1, dur: 1.1, attack: 0.3, release: 0.7, vel: 0.5, gain: 0.32 })
    line(s, WOL, 'violins', [[G4, 1], [A4, 1], [B4, 1], [Cs5, 1], [D5, 1], [G5, 5]], { step: 0.08, release: 0.7, vel: 0.75, gain: 0.45, pan: 0.1 })
    SWEEP.forEach((m, i) => note(s, WOL, 'harp', m + 12, { at: 0.38 + i * 0.025, vel: 0.4 + i * 0.03, gain: 0.22, pan: -0.3 + i * 0.05 }))
    note(s, WOL, 'glock', G6, { at: 0.42, vel: 0.55, gain: 0.18, pan: 0.4 })
    note(s, WOL, 'glass', D5, { at: 0.42, dur: 0.8, attack: 0.2, release: 0.6, vel: 0.5, gain: 0.16, pan: -0.35 })
  },

  /** The opening: each corps flashes its colour in turn (red's timpani, orange's pizzicato, yellow's tritone, green's
   *  fifth, blue's flute, indigo's chime, violet's sigh, black's toll, white's glass) over a swelling roll; then the Oath
   *  rises whole in the violins to the octave over the horn's fifths and the cellos, and the choir and glockenspiel
   *  crown the G. About four seconds. */
  'gameStart:wol': s => {
    const at = (i: number) => i * 0.17
    note(s, WOL, 'timpRoll', G2, { dur: 1.55, attack: 1.2, release: 0.2, vel: 0.3, gain: 0.32 })
    note(s, WOL, 'timp', G2, { at: at(0), vel: 0.5, gain: 0.28 })
    ;[G4, B4].forEach((m, k) => note(s, WOL, 'pizz', m, { at: at(1) + k * 0.05, vel: 0.6, gain: 0.51, pan: -0.4 }))
    chordOf(s, WOL, 'violas', [G3, Cs4], { at: at(2), dur: 0.3, attack: 0.03, release: 0.35, vel: 0.55, gain: 0.42 })
    note(s, WOL, 'horn', D4, { at: at(3), dur: 0.3, attack: 0.03, release: 0.35, vel: 0.65, gain: 0.51 })
    note(s, WOL, 'flute', Cs6, { at: at(4), dur: 0.3, attack: 0.03, release: 0.35, vel: 0.55, gain: 0.48, pan: 0.4 })
    note(s, WOL, 'chimes', D5, { at: at(5), vel: 0.5, gain: 0.34, pan: 0.2 })
    line(s, WOL, 'clarinet', [[Cs5, 1], [B4, 1]], { at: at(6), step: 0.09, release: 0.35, vel: 0.5, gain: 0.41, pan: -0.2 })
    note(s, WOL, 'chimes', G4, { at: at(7), vel: 0.5, gain: 0.34, pan: -0.3 })
    note(s, WOL, 'glass', G5, { at: at(8), dur: 0.5, attack: 0.08, release: 0.4, vel: 0.5, gain: 0.27, pan: 0.35 })
    // the Oath, whole
    const t = 1.6
    note(s, WOL, 'timp', G2, { at: t, vel: 0.8, gain: 0.38 })
    chordOf(s, WOL, 'cellos', [G2, D3], { at: t, dur: 2.0, attack: 0.08, release: 0.9, vel: 0.65, gain: 0.5 })
    line(s, WOL, 'horn', [[G3, 2], [D4, 2], [B3, 6]], { at: t, step: 0.2, release: 0.9, vel: 0.75, gain: 0.38, pan: -0.15 })
    line(s, WOL, 'violins', [[G4, 1], [A4, 1], [B4, 1], [Cs5, 1], [D5, 3], [G5, 5]], { at: t, step: 0.16, release: 0.9, vel: 0.8, gain: 0.5, pan: 0.1 })
    chordOf(s, WOL, 'choirAh', [G4, B4, D5], { at: t + 0.64, dur: 1.4, attack: 0.4, release: 0.9, vel: 0.55, gain: 0.32 })
    SWEEP.forEach((m, i) => note(s, WOL, 'harp', m, { at: t + 1.05 + i * 0.03, vel: 0.4 + i * 0.03, gain: 0.24, pan: -0.3 + i * 0.05 }))
    note(s, WOL, 'timp', G2, { at: t + 1.12, vel: 0.6, gain: 0.22 })
    note(s, WOL, 'glock', G6, { at: t + 1.15, vel: 0.55, gain: 0.2, pan: 0.4 })
    note(s, WOL, 'glock', D7, { at: t + 1.3, vel: 0.45, gain: 0.15, pan: 0.45 })
  },

  // ── the moves, in War of Light's voice ──

  /** Your turn: the harp plucks the fifths (G D G), the horn answers on B over a soft timpani, violins hold D and F#. */
  'yourTurn@wol': s => {
    ;[G3, D4, G4].forEach((m, i) => note(s, WOL, 'harp', m, { at: i * 0.09, vel: 0.65, gain: 0.38, pan: -0.2 + i * 0.1 }))
    note(s, WOL, 'timp', G2, { at: 0.27, vel: 0.55, gain: 0.35 })
    note(s, WOL, 'horn', B3, { at: 0.27, dur: 0.55, attack: 0.06, release: 0.45, vel: 0.7, gain: 0.38 })
    chordOf(s, WOL, 'violins', [D5, Fs5], { at: 0.27, dur: 0.5, attack: 0.12, release: 0.45, vel: 0.5, gain: 0.3 })
    note(s, WOL, 'glock', D7, { at: 0.3, vel: 0.45, gain: 0.14, pan: 0.35 })
  },

  /** A power lands: a bowed vibraphone D swells under a harp G and a glass C# (the Oath's bright fourth). */
  'powerLand@wol': s => {
    note(s, WOL, 'vibesBowed', D5, { dur: 0.6, attack: 0.08, release: 0.5, vel: 0.6, gain: 0.6 })
    note(s, WOL, 'harp', G5, { vel: 0.6, gain: 0.45, pan: 0.2 })
    note(s, WOL, 'glass', Cs5, { at: 0.04, dur: 0.5, attack: 0.15, release: 0.45, vel: 0.45, gain: 0.21, pan: -0.25 })
  },

  /** A card dealt: one pizzicato D and a soft harp A above. */
  'deal@wol': s => {
    note(s, WOL, 'pizz', D4, { vel: 0.55, gain: 0.22 })
    note(s, WOL, 'harp', A5, { at: 0.02, vel: 0.4, gain: 0.12, pan: 0.2 })
  },

  /** The turn passes on: the harp sighs down the Oath (D C# B) over a low pizzicato G. */
  'turnPass@wol': s => {
    note(s, WOL, 'pizz', G3, { vel: 0.5, gain: 0.25, pan: -0.2 })
    ;[D5, Cs5, B4].forEach((m, i) => note(s, WOL, 'harp', m, { at: 0.04 + i * 0.08, vel: 0.5 - i * 0.05, gain: 0.28, pan: 0.1 + i * 0.05 }))
  },
}
