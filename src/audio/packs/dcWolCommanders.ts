// War of Light's commanders: one call each (`commander:<card id>`), played when a commander is called into play (the
// CALLED! beat, on every phone). Every call shares one frame fitted to the caller's animation, and fills it with that
// hero: its motif (from its draft theme, recast in the Oath's world) and a small gesture for what it does in play.
//
//   0.00–0.30  the card rises: the ring charges in the corps' chord, a noise riser, a soft timpani roll
//   0.30       CALLED!: timpani and the corps' stab (always with a layer above 300 Hz, for phone speakers)
//   0.30–1.20  the card is held: the hero's motif
//   1.20–1.56  the card flies back: a sweep down, the motif's last note held
//   1.56       the squash: a seat note (the ability's gesture), then the ring-out to about 2.3 s

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import { chordOf, line, midiHz, note } from '../sampler'
import { WOL, N, charge, lydian, riser, run, whoosh } from './dcWolKit'
import { lead } from '../voices'

const HIT = 0.3, HELD = 0.3, BACK = 1.2, SEAT = 1.56

/** The frame every call shares: the charge, the hit's weight, the return's sweep. The corps' stab, the motif and the seat
 *  are the commander's own. */
function frame(s: Synth, chargeChord: number[], o: { down?: boolean; roll?: number } = {}) {
  charge(s, chargeChord, { dur: HIT, gain: 0.08 })
  riser(s, { dur: HIT, from: 400, to: 3500, gain: 0.035 })
  note(s, WOL, 'timpRoll', N.G2, { dur: HIT, attack: 0.2, release: 0.1, vel: 0.3, gain: o.roll ?? 0.25 })
  note(s, WOL, 'timp', N.G2, { at: HIT, vel: 0.75, gain: 0.3, dur: 0.6, release: 0.3 })
  if (o.down !== false) whoosh(s, { at: BACK, dur: 0.36, from: 3000, to: 700, gain: 0.03, pan: -0.2 })
}

export const DC_WOL_COMMANDERS: Record<string, CueFn> = {
  // ── Yellow: fear ──
  /** Psycho-Pirate, two masks: the clarinet sings his octatonic line while the flute shadows it a tritone and an octave
   *  up, ending on the G/C# tritone; a wavering lead underneath (mind control), a glass C#. The first two discards each
   *  turn: two soft pizzicato plucks as he sits. */
  'commander:wlcPsychoPirate': s => {
    frame(s, [N.G4, N.Cs5])
    chordOf(s, WOL, 'choirOo', [N.G4, N.Cs5], { at: HIT, dur: 0.6, attack: 0.03, release: 0.4, vel: 0.6, gain: 0.32 })
    const mask = [N.Cs4, N.Fs4, N.Bb4, N.E4, N.A4, N.Ds4, N.G4]
    line(s, WOL, 'clarinet', mask.map(m => [m, 1] as [number, number]), { at: HELD + 0.02, step: 0.12, release: 0.35, vel: 0.65, gain: 0.4, pan: -0.3 })
    line(s, WOL, 'flute', mask.map(m => [m + 18, 1] as [number, number]), { at: HELD + 0.08, step: 0.12, release: 0.35, vel: 0.5, gain: 0.3, pan: 0.35 })
    lead(s, midiHz(N.G3), { at: HELD, dur: 1.0, attack: 0.25, release: 0.4, gain: 0.025, wave: 'square', unison: 2, bright: 0.3 })
    note(s, WOL, 'glass', N.Cs5, { at: 0.5, dur: 1.0, attack: 0.3, release: 0.5, vel: 0.5, gain: 0.16, pan: 0.2 })
    run(s, 'pizz', [N.D4, N.G4], { at: SEAT, step: 0.12, ring: 0.4, vel: 0.55, gain: 0.3 })
    note(s, WOL, 'glock', N.D6, { at: SEAT + 0.24, dur: 0.6, vel: 0.4, gain: 0.12, pan: 0.4 })
  },
  /** Sinestro, the Oath corrupted: the horn bends the ascent onto C# and falls through B flat, cellos an octave below;
   *  each Madness goes off twice, so the last cell comes back as a quieter echo in violas and glass. */
  'commander:wlcSinestro': s => {
    frame(s, [N.G3, N.Cs4, N.G4])
    chordOf(s, WOL, 'choirOo', [N.G4, N.Cs5], { at: HIT, dur: 0.5, attack: 0.02, release: 0.35, vel: 0.7, gain: 0.3 })
    chordOf(s, WOL, 'violins', [N.G4, N.Cs5], { at: HIT, dur: 0.18, attack: 0.01, release: 0.15, vel: 0.9, gain: 0.32 })
    const corrupt: [number, number][] = [[N.D3, 1], [N.F3, 1], [N.G3, 1], [N.Cs4, 2], [N.Bb3, 1], [N.G3, 1], [N.D3, 3]]
    line(s, WOL, 'horn', corrupt, { at: HELD + 0.05, step: 0.1, release: 0.4, vel: 0.85, gain: 0.45 })
    line(s, WOL, 'cellos', corrupt.map(([m, b]) => [m - 12, b] as [number, number]), { at: HELD + 0.05, step: 0.1, release: 0.4, vel: 0.6, gain: 0.3 })
    line(s, WOL, 'violas', [[N.Bb3, 1], [N.G3, 1], [N.D4, 3]], { at: SEAT - 0.2, step: 0.1, release: 0.4, vel: 0.4, gain: 0.22, pan: 0.3 })
    note(s, WOL, 'glass', N.D5, { at: SEAT, dur: 0.6, attack: 0.15, release: 0.4, vel: 0.4, gain: 0.12, pan: -0.3 })
  },

  // ── Black: death ──
  /** Hawkman, wings: the horn's long-short call (G F# G B flat A G) with paired timpani wingbeats under the long notes
   *  and violins swelling like wind; the first card from his pile each turn: the harp rises through the fifths. */
  'commander:wlcHawkman': s => {
    frame(s, [N.G3, N.Bb3, N.D4])
    chordOf(s, WOL, 'violins', [N.G4, N.Bb4, N.D5], { at: HIT, dur: 0.25, attack: 0.01, release: 0.2, vel: 0.85, gain: 0.34 })
    line(s, WOL, 'horn', [[N.G3, 1.5], [N.Fs3, 1], [N.G3, 1.5], [N.Bb3, 1], [N.A3, 1], [N.G3, 2]], { at: HELD + 0.05, step: 0.11, release: 0.4, vel: 0.8, gain: 0.45 })
    ;[0.36, 0.69].forEach(t => [0, 0.09].forEach(d => note(s, WOL, 'timp', N.G2, { at: t + d, vel: 0.5, gain: 0.26, dur: 0.5 })))
    chordOf(s, WOL, 'violins', [N.G4, N.D5], { at: HELD + 0.1, dur: 0.85, attack: 0.3, release: 0.4, vel: 0.45, gain: 0.26 })
    whoosh(s, { at: 0.55, dur: 0.4, from: 900, to: 2400, gain: 0.02, pan: 0.4 })
    run(s, 'harp', [N.G3, N.D4, N.G4], { at: SEAT, step: 0.06, ring: 0.8, vel: 0.6, gain: 0.32 })
  },
  /** Black Hand, a funeral bell: the chimes toll his Phrygian motif over a heartbeat in the timpani and a swelling cello
   *  G/A flat; the choir sinks B to B flat. Any number of Undying from his pile: the tail climbs out three times. */
  'commander:wlcBlackHand': s => {
    frame(s, [N.G3, N.Ab3, N.D4], { roll: 0.2 })
    chordOf(s, WOL, 'cellos', [N.G2, N.Ab2], { at: HIT, dur: 1.2, attack: 0.25, release: 0.5, vel: 0.55, gain: 0.4 })
    run(s, 'chimes', [N.G4, N.Ab4, N.G4, N.Ab4, N.Bb4, N.Ab4, N.G4], { at: HELD, step: 0.13, ring: 0.9, vel: 0.55, gain: 0.28, spread: 0.3 })
    ;[0.5, 0.62, 0.95, 1.07].forEach(t => note(s, WOL, 'timp', N.G2, { at: t, vel: 0.4, gain: 0.22, dur: 0.4 }))
    line(s, WOL, 'choirOo', [[N.B3, 4], [N.Bb3, 6]], { at: HELD + 0.1, step: 0.1, attack: 0.2, release: 0.5, vel: 0.5, gain: 0.3 })
    ;[N.G3, N.D4, N.G4].forEach((m, i) => note(s, WOL, 'pizz', m, { at: SEAT + i * 0.11, dur: 0.4, vel: 0.5 + i * 0.1, gain: 0.3 }))
  },

  // ── Red: rage ──
  /** The Black Racer, speed: the timpani carry his line (G A flat G B flat A flat G) under racing pizzicato and two ski
   *  whooshes, left then right; the horn breaks on B flat. The first card of his destroyed each turn draws one: a harp D. */
  'commander:wlcBlackRacer': s => {
    frame(s, [N.G3, N.Ab3, N.D4])
    chordOf(s, WOL, 'violins', [N.Bb4, N.Ab4 + 12], { at: HIT, dur: 0.15, attack: 0.01, release: 0.1, vel: 0.95, gain: 0.32 })
    ;[N.G2, N.Ab2, N.G2, N.Bb2, N.Ab2, N.G2].forEach((m, i) => note(s, WOL, 'timp', m, { at: HELD + i * 0.14, vel: 0.65 + i * 0.04, gain: 0.36, dur: 0.4 }))
    for (let i = 0; i < 12; i++) note(s, WOL, 'pizz', i % 2 ? N.Ab3 : N.G3, { at: HELD + 0.05 + i * 0.065, dur: 0.15, vel: 0.5 + i * 0.03, gain: 0.22, pan: -0.4 + i * 0.07 })
    whoosh(s, { at: 0.5, dur: 0.25, from: 4000, to: 900, gain: 0.04, pan: -0.6 })
    whoosh(s, { at: 0.85, dur: 0.25, from: 4000, to: 900, gain: 0.04, pan: 0.6 })
    line(s, WOL, 'horn', [[N.G3, 1], [N.A3, 1], [N.Bb3, 4]], { at: 0.95, step: 0.08, attack: 0.02, release: 0.35, vel: 0.95, gain: 0.42 })
    note(s, WOL, 'harp', N.D5, { at: SEAT, dur: 0.9, vel: 0.65, gain: 0.32, pan: 0.3 })
  },
  /** Mera, Red Lantern, an ocean in rage: the horn's line grinds on red's A flat while the harp heaves up and down in two
   *  waves over cello stabs; Devour (cheaper with her): a gulp, a falling sweep with the violas dropping B flat to G. */
  'commander:wlcMera': s => {
    frame(s, [N.G3, N.Ab3, N.D4])
    chordOf(s, WOL, 'cellos', [N.G2, N.Ab2], { at: HIT, dur: 0.18, attack: 0.01, release: 0.12, vel: 0.95, gain: 0.4 })
    chordOf(s, WOL, 'violins', [N.G4, N.Ab4], { at: HIT, dur: 0.2, attack: 0.01, release: 0.15, vel: 0.85, gain: 0.3 })
    line(s, WOL, 'horn', [[N.G3, 1], [N.G3, 0.5], [N.Ab3, 0.5], [N.G3, 1], [N.D4, 1], [N.C4, 1], [N.Ab3, 3]], { at: HELD + 0.05, step: 0.11, release: 0.4, vel: 0.85, gain: 0.44 })
    const wave = [N.G3, N.B3, N.D4, N.Fs4, N.A4, N.D5]
    run(s, 'harp', [...wave, ...[...wave].reverse()], { at: HELD + 0.05, step: 0.035, ring: 0.22, vel: 0.5, gain: 0.24 })
    run(s, 'harp', [...wave, ...[...wave].reverse()], { at: HELD + 0.5, step: 0.035, ring: 0.22, vel: 0.5, gain: 0.24 })
    ;[0.62, 0.95].forEach(t => chordOf(s, WOL, 'cellos', [N.G2, N.Ab2], { at: t, dur: 0.12, attack: 0.01, release: 0.1, vel: 0.8, gain: 0.3 }))
    s.swept({ at: SEAT - 0.1, from: 1200, to: 200, dur: 0.3, type: 'sawtooth', gain: 0.05, freq: midiHz(N.G2), q: 5 })
    line(s, WOL, 'violas', [[N.Bb3, 1], [N.G3, 3]], { at: SEAT, step: 0.12, release: 0.35, vel: 0.6, gain: 0.3 })
  },

  // ── White: life ──
  /** The Entity's Champion, life from strangeness: choir and violins climb the Oath's whole-tone heart (G A B C#) and
   *  turn back, then open onto white's octave G with a glass; Resurrect 3: three harp notes rising. */
  'commander:wlcChampion': s => {
    frame(s, [N.G4, N.B4, N.D5])
    chordOf(s, WOL, 'choirAh', [N.G4, N.B4, N.D5], { at: HIT, dur: 0.4, attack: 0.03, release: 0.3, vel: 0.65, gain: 0.32 })
    const whole: [number, number][] = [[N.G4, 1], [N.A4, 1], [N.B4, 1], [N.Cs5, 1.5], [N.B4, 1], [N.A4, 1], [N.G5, 4]]
    line(s, WOL, 'violins', whole, { at: HELD + 0.05, step: 0.11, release: 0.6, vel: 0.75, gain: 0.44 })
    line(s, WOL, 'choirAh', whole.map(([m, b]) => [m - 12, b] as [number, number]), { at: HELD + 0.05, step: 0.11, attack: 0.08, release: 0.6, vel: 0.5, gain: 0.26 })
    note(s, WOL, 'glass', N.G5, { at: 1.0, dur: 0.9, attack: 0.15, release: 0.5, vel: 0.5, gain: 0.16, pan: 0.35 })
    run(s, 'harp', [N.G4, N.D5, N.G5], { at: SEAT, step: 0.09, ring: 0.9, vel: 0.6, gain: 0.3 })
  },
  /** Kyle Rayner, every colour: the G Lydian run climbs one note per instrument (pizz, harp, clarinet, flute, glock,
   *  violins, vibes, choir), an FM ring charging under it; each Resurrect pays twice: two glints at the end. */
  'commander:wlcKyle': s => {
    frame(s, [N.G4, N.B4, N.D5, N.Fs5])
    chordOf(s, WOL, 'violins', [N.G4, N.D5], { at: HIT, dur: 0.2, attack: 0.01, release: 0.15, vel: 0.8, gain: 0.28 })
    const colours: [string, number][] = [['pizz', N.G4], ['harp', N.A4], ['clarinet', N.B4], ['flute', N.Cs5 + 12], ['glock', N.D6 + 12], ['violins', N.E5], ['vibesBowed', N.Fs5], ['choirAh', N.G5 - 12]]
    colours.forEach(([inst, m], i) => note(s, WOL, inst, m, { at: HELD + 0.04 + i * 0.1, dur: inst === 'violins' || inst === 'choirAh' || inst === 'vibesBowed' ? 0.9 - i * 0.05 : 0.5, attack: 0.02, release: 0.45, vel: 0.6, gain: 0.3, pan: -0.5 + i * 0.14 }))
    charge(s, [N.G4, N.B4, N.D5], { at: HELD, dur: 0.8, gain: 0.04 })
    note(s, WOL, 'glass', N.G5, { at: SEAT, dur: 0.5, attack: 0.05, release: 0.4, vel: 0.5, gain: 0.15, pan: -0.3 })
    note(s, WOL, 'glock', N.B6, { at: SEAT + 0.14, dur: 0.6, vel: 0.5, gain: 0.14, pan: 0.4 })
  },

  // ── Blue: hope ──
  /** The Atom, shrinking: a falling Lydian line that gets smaller in sound and in time, flute to glockenspiel, the steps
   *  shortening, to one tiny ping; mills two: two quiet pizzicato drops. */
  'commander:wlcAtom': s => {
    frame(s, [N.G4, N.B4, N.D5, N.Fs5], { down: false })
    chordOf(s, WOL, 'violins', [N.G4, N.B4, N.Fs5], { at: HIT, dur: 0.6, attack: 0.05, release: 0.4, vel: 0.5, gain: 0.3 })
    const fall: [string, number][] = [['flute', N.Fs5 + 12], ['flute', N.E5 + 12], ['flute', N.D6], ['glock', N.Cs5 + 24], ['glock', N.B6], ['glock', N.A6], ['glock', N.G6]]
    let t = HELD + 0.05
    fall.forEach(([inst, m], i) => { note(s, WOL, inst, m, { at: t, dur: inst === 'flute' ? 0.16 : 0.5, release: 0.2, vel: 0.6 - i * 0.05, gain: 0.32 - i * 0.025, pan: 0.1 + i * 0.05 }); t += 0.13 - i * 0.013 })
    note(s, WOL, 'glock', N.G6 + 12, { at: t + 0.12, dur: 0.4, vel: 0.35, gain: 0.1, pan: 0.5 })
    run(s, 'pizz', [N.D4, N.G3], { at: SEAT, step: 0.13, ring: 0.35, vel: 0.45, gain: 0.25 })
  },
  /** Aquaman, the tide: violins sing his line (already in G) over the horn's fifth; three harp swells (the Tide and its
   *  two more), flute bubbles, violas and cellos swelling in twice. */
  'commander:wlcAquaman': s => {
    frame(s, [N.G4, N.B4, N.D5])
    chordOf(s, WOL, 'horn', [N.G3, N.D4], { at: HIT, dur: 1.2, attack: 0.04, release: 0.5, vel: 0.7, gain: 0.4 })
    line(s, WOL, 'violins', [[N.G4, 1], [N.D5, 1], [N.B4, 1.5], [N.E5, 1.5], [N.D5, 1], [N.G5, 3]], { at: HELD + 0.05, step: 0.11, release: 0.5, vel: 0.75, gain: 0.44 })
    const swell = lydian(N.G3, 7)
    ;[HELD, 0.7, 1.1].forEach((at, k) => run(s, 'harp', swell, { at, step: 0.03, ring: 0.2, vel: 0.4 + k * 0.05, gain: 0.18, pan: -0.3 + k * 0.3 }))
    ;[0.55, 0.62, 0.9, 0.97].forEach((at, i) => note(s, WOL, 'flute', i % 2 ? N.E5 + 12 : N.D6, { at, dur: 0.06, release: 0.08, vel: 0.4, gain: 0.16, pan: 0.4 }))
    ;[HELD + 0.1, 0.85].forEach(at => chordOf(s, WOL, 'violas', [N.G3, N.D4], { at, dur: 0.4, attack: 0.2, release: 0.3, vel: 0.45, gain: 0.22 }))
    note(s, WOL, 'harp', N.G4, { at: SEAT, dur: 0.9, vel: 0.6, gain: 0.3 })
  },

  // ── Violet: love ──
  /** Star Sapphire, crystal: a bowed vibraphone D and a glass C# ring over the choir's warm G; the violins sigh (D C# B)
   *  and the clarinet answers a third below. Discard two, draw two: the harp falls two notes and rises two. */
  'commander:wlcStarSapphire': s => {
    frame(s, [N.G4, N.B4, N.D5, N.Fs5])
    note(s, WOL, 'vibesBowed', N.D5, { at: HIT, dur: 1.1, attack: 0.04, release: 0.5, vel: 0.6, gain: 0.34 })
    note(s, WOL, 'glass', N.Cs5, { at: HIT + 0.05, dur: 1.0, attack: 0.2, release: 0.5, vel: 0.45, gain: 0.14, pan: 0.3 })
    chordOf(s, WOL, 'choirOo', [N.G3, N.D4], { at: HIT, dur: 1.2, attack: 0.2, release: 0.5, vel: 0.45, gain: 0.28 })
    line(s, WOL, 'violins', [[N.D5, 2], [N.Cs5, 1], [N.B4, 4]], { at: HELD + 0.15, step: 0.12, attack: 0.08, release: 0.5, vel: 0.7, gain: 0.42, pan: 0.15 })
    line(s, WOL, 'clarinet', [[N.B4, 2], [N.A4, 1], [N.G4, 4]], { at: HELD + 0.15, step: 0.12, attack: 0.08, release: 0.5, vel: 0.5, gain: 0.28, pan: -0.2 })
    run(s, 'harp', [N.D5, N.B4], { at: SEAT, step: 0.08, ring: 0.5, vel: 0.5, gain: 0.26 })
    run(s, 'harp', [N.D5, N.G5], { at: SEAT + 0.2, step: 0.08, ring: 0.8, vel: 0.55, gain: 0.28 })
  },
  /** Wonder Woman, Star Sapphire, a march softened by love: the horn marches the Oath with violins an octave up over
   *  timpani and a pizzicato bass, and resolves through the violins' sigh; glass and glock lasso glints; up to +3 Power:
   *  three glockenspiel notes rising. */
  'commander:wlcWonderWoman': s => {
    frame(s, [N.G4, N.B4, N.D5])
    chordOf(s, WOL, 'violins', [N.G4, N.B4, N.D5], { at: HIT, dur: 0.2, attack: 0.01, release: 0.15, vel: 0.85, gain: 0.32 })
    const march: [number, number][] = [[N.G3, 1], [N.A3, 1], [N.B3, 1], [N.Cs4, 1], [N.B3, 1], [N.D4, 2]]
    line(s, WOL, 'horn', march, { at: HELD + 0.05, step: 0.1, release: 0.35, vel: 0.85, gain: 0.42 })
    line(s, WOL, 'violins', march.map(([m, b]) => [m + 12, b] as [number, number]), { at: HELD + 0.05, step: 0.1, release: 0.35, vel: 0.65, gain: 0.3 })
    ;[0, 0.2, 0.4, 0.6].forEach((d, i) => note(s, WOL, 'timp', i % 2 ? N.D3 : N.G2, { at: HELD + 0.05 + d, vel: 0.5, gain: 0.24, dur: 0.25 }))
    ;[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].forEach((d, i) => note(s, WOL, 'pizz', i % 2 ? N.D3 : N.G2 + 12, { at: HELD + 0.05 + d, dur: 0.12, vel: 0.5, gain: 0.2 }))
    line(s, WOL, 'violins', [[N.D5, 1], [N.Cs5, 1], [N.B4, 4]], { at: 1.05, step: 0.12, release: 0.5, vel: 0.65, gain: 0.36 })
    note(s, WOL, 'glass', N.D5, { at: 1.05, dur: 0.6, attack: 0.1, release: 0.4, vel: 0.4, gain: 0.12, pan: -0.35 })
    run(s, 'glock', [N.G6, N.B6, N.D6 + 12], { at: SEAT, step: 0.1, ring: 0.6, vel: 0.5, gain: 0.14 })
  },
}

