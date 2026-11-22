// War of Light on recorded instruments (the bank in banks/dcWol.ts: strings, horn, woodwinds, harp, timpani, glock,
// glass, bowed vibraphone, chimes, choir). Its music is the Oath: G A B C# D in G Lydian, always over a G pedal, in three
// cells (the ascent, the sigh D C# B, the fifths G D G). Cues here replace the synthesized versions in the DC pack; until
// an instrument has loaded, its synthesized stand-in plays (sampler.ts).

import type { CueFn } from '../types'
import { DC_WOL_BANK } from '../banks/dcWol'
import { SampleBank, chordOf, line, note, wantBank } from '../sampler'
import { n } from './dcThemes'

export const WOL = new SampleBank(DC_WOL_BANK)

/** Start fetching War of Light's core instruments (called when the set is chosen). */
export const wantWol = () => wantBank(WOL)

const G2 = n('G2'), D3 = n('D3'), G3 = n('G3'), B3 = n('B3'), D4 = n('D4'), G4 = n('G4'), A4 = n('A4'), B4 = n('B4')
const Cs5 = n('C#5'), D5 = n('D5'), Fs5 = n('F#5'), G5 = n('G5'), B5 = n('B5'), D6 = n('D6'), G6 = n('G6')
/** G Lydian upward from G3, for harp sweeps. */
const SWEEP = [G3, n('A3'), B3, n('C#4'), D4, n('E4'), n('F#4'), G4, A4, B4, Cs5, D5]

export const DC_WOL_SAMPLED: Record<string, CueFn> = {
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
}
