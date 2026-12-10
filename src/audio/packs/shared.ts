// The shared sounds, only for games with no pack of their own (Clocktower, Fake Artist…): a lamplit table, soft wooden clicks
// and warm two-note calls. A game with its own pack (Duel, DC) never plays these: no two games share a sound.

import type { SoundPack } from '../types'

const N = { C4: 261.63, E4: 329.63, G4: 392, A4: 440, C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5 }

export const sharedPack: SoundPack = {
  id: 'shared',
  name: 'Games with no pack of their own (shared)',
  groups: [
    { label: 'Interface: buttons and sheets', cues: ['tap', 'toggle', 'sheetIn', 'sheetOut', 'error', 'toast'] },
    { label: 'The room: joining and leaving', cues: ['join', 'leave', 'playAgain'] },
    { label: 'Turns and timers', cues: ['yourTurn', 'call', 'countdown', 'tick'] },
    { label: 'Watchers: the crowd', cues: ['crowd'] },
    { label: 'Endings', cues: ['win', 'lose', 'draw'] },
  ],
  cues: {
    tap: s => {
      s.tone({ freq: s.hz(520) * s.vary(), type: 'sine', dur: 0.06, gain: 0.12, attack: 0.002 })
      s.noise({ dur: 0.02, gain: 0.05, filter: 'highpass', freq: 2500 })
    },
    toggle: s => {
      s.tone({ freq: 440, type: 'triangle', dur: 0.07, gain: 0.12 })
      s.tone({ freq: 660, type: 'triangle', dur: 0.09, gain: 0.1, at: 0.05 })
    },
    sheetIn: s => s.noise({ dur: 0.16, gain: 0.07, filter: 'bandpass', freq: 500, to: 1800, q: 0.6 }),
    sheetOut: s => s.noise({ dur: 0.14, gain: 0.06, filter: 'bandpass', freq: 1800, to: 500, q: 0.6 }),
    join: s => s.run([N.G4, N.C5], 0.09, { type: 'triangle', dur: 0.3, gain: 0.14 }),
    leave: s => s.run([N.C5, N.G4], 0.09, { type: 'triangle', dur: 0.3, gain: 0.1 }),
    countdown: s => s.tone({ freq: N.A4, type: 'sine', dur: 0.14, gain: 0.16 }),
    tick: s => s.tone({ freq: 1200, type: 'square', dur: 0.025, gain: 0.04, attack: 0.001 }),
    error: s => {
      s.tone({ freq: 200, type: 'sawtooth', dur: 0.18, gain: 0.08, to: 150 })
      s.tone({ freq: 190, type: 'sawtooth', dur: 0.18, gain: 0.08, at: 0.1, to: 140 })
    },
    toast: s => s.tone({ freq: N.E5, type: 'sine', dur: 0.2, gain: 0.1 }),
    // The crowd: a watcher's emote lands on every player's screen. Quiet and brief (a soft pop and a bright blink), no haptic.
    crowd: s => {
      s.tone({ freq: 392 * s.vary(), type: 'sine', dur: 0.09, gain: 0.07, to: 540 })
      s.tone({ freq: N.C6, type: 'triangle', dur: 0.12, gain: 0.035, at: 0.05 })
    },
    // Your turn: warm and rising; the first sound a player learns to trust.
    yourTurn: s => s.run([N.C5, N.E5, N.G5], 0.11, { type: 'triangle', dur: 0.32, gain: 0.18 }),
    call: s => s.run([880, 1174.66], 0.09, { type: 'triangle', dur: 0.3, gain: 0.18 }),
    win: s => {
      s.run([N.C5, N.E5, N.G5, N.C6], 0.12, { type: 'triangle', dur: 0.5, gain: 0.18 })
      s.chord([N.C5, N.E5, N.G5], { type: 'sine', dur: 1.1, gain: 0.2, at: 0.5 })
    },
    lose: s => s.run([N.G4, N.E4, N.C4], 0.16, { type: 'triangle', dur: 0.5, gain: 0.14 }),
    draw: s => s.run([N.E4, N.G4], 0.14, { type: 'triangle', dur: 0.45, gain: 0.14 }),
    playAgain: s => s.run([N.C5, N.G5], 0.08, { type: 'sine', dur: 0.26, gain: 0.14 }),
  },
  haptic: {
    tap: 'tap',
    toggle: 'select',
    error: 'fail',
    yourTurn: 'turn',
    call: 'alert',
    win: 'success',
    lose: 'fail',
  },
}
