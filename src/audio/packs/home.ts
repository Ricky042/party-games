// Home's sound: the lamplit games room (Home, All games, Create and Join room, Open rooms, the You and What's new sheets).
// The room is the app's own, not a game's, so it has its own pack and its own instruments: a vibraphone and a celesta for
// the chimes, an upright bass for the floor, woodblocks, claves and a brush for the taps (the Home bank, banks/home.ts,
// recorded; each part plays a synth stand-in until its file has decoded). Late-evening lounge harmony in F major: Fmaj9,
// Dm9, Bbmaj9 and C9sus. Taps are wood on wood, the way a box lid or a game piece sounds on a table; chimes answer the
// moments (a room found, a room made, a friend's room appearing); the code boxes climb F major pentatonic one step a
// character so a full code is a little tune. The `lamplight` bed plays under every Home view (homeBed.ts).

import type { SoundPack } from '../types'
import { HOME_PLAY_CUES, HOME_SCORE_CUES, HOME_UI_CUES } from '../derive/homeCues'
import { CHORDS, HOME, M, bass, brush, cel, roll, vibe, wood } from './homeKit'
import { lamplightBed } from './homeBed'

export { HOME, wantHome } from './homeKit'

export const homePack: SoundPack = {
  id: 'home',
  name: 'Home: the lamplit games room (Home, All games, Join, Open rooms)',
  groups: [
    { label: 'Interface: taps, back, sheets', cues: HOME_UI_CUES },
    { label: "Home's table", cues: ['boxPick', 'seeAll', 'bannerPick', 'codeFound', 'codeMissing', 'rejoinOffer', 'whatsNew'] },
    { label: 'Open rooms', cues: ['roomsOpen', 'roomAppear', 'roomGone', 'ticketPick'] },
    { label: 'Into a room, and back', cues: ['created', 'joined', 'watch', ...HOME_SCORE_CUES] },
  ],
  space: 0.3,
  banks: [HOME],
  // evened out by the ear tool against the shared pack's taps: a mistake a little softer, the notifications a little louder
  trim: { error: 0.75, rejoinOffer: 1.4, roomAppear: 1.4 },
  cues: {
    // ── interface ──
    tap: s => wood(s, 'blockHi', { gain: 0.3, vel: 0.45 }),
    back: s => {
      wood(s, 'blockLo', { gain: 0.3, vel: 0.45 })
      vibe(s, M.C5, { at: 0.04, gain: 0.12, vel: 0.35, dur: 0.6 })
      vibe(s, M.F4, { at: 0.12, gain: 0.12, vel: 0.35, dur: 0.8 })
    },
    chip: s => {
      wood(s, 'claves', { gain: 0.22, vel: 0.4 })
      cel(s, M.A5, { at: 0.01, gain: 0.12, vel: 0.35, dur: 0.5 })
    },
    sheetIn: s => {
      brush(s, { gain: 0.35, vel: 0.4 })
      roll(s, [M.F4, M.A4, M.C5, M.E5], { at: 0.05, gain: 0.22, vel: 0.35, roll: 0.03, dur: 1.2 })
    },
    sheetOut: s => {
      brush(s, { gain: 0.3, vel: 0.35 })
      vibe(s, M.E5, { at: 0.03, gain: 0.1, vel: 0.3, dur: 0.5 })
      vibe(s, M.C5, { at: 0.09, gain: 0.1, vel: 0.3, dur: 0.8 })
    },
    // a wrong move, said kindly: two low knocks and a falling minor third, never a buzzer
    error: s => {
      wood(s, 'blockLo', { gain: 0.32, vel: 0.5 })
      wood(s, 'blockLo', { at: 0.11, gain: 0.26, vel: 0.4 })
      vibe(s, M.Ab4, { at: 0.05, gain: 0.18, vel: 0.45, dur: 0.5 })
      vibe(s, M.F4, { at: 0.2, gain: 0.18, vel: 0.4, dur: 0.9 })
    },
    // one character into the code boxes: celesta and vibes in unison, up the pentatonic (codeKeyPitch)
    codeKey: s => {
      wood(s, 'claves', { gain: 0.14, vel: 0.35 })
      cel(s, M.F5, { gain: 0.16, vel: 0.4, dur: 0.6 })
      vibe(s, M.F5, { gain: 0.1, vel: 0.35, dur: 0.6 })
    },
    codeDelete: s => wood(s, 'blockLo', { gain: 0.2, vel: 0.35 }),

    // ── Home's table ──
    // a game box lifted off the stack: the lid's knock, then the room's two notes rising onto the fifth
    boxPick: s => {
      wood(s, 'blockLo', { gain: 0.34, vel: 0.55 })
      bass(s, M.F2, { at: 0.03, gain: 0.3, dur: 0.9 })
      vibe(s, M.C5, { at: 0.04, gain: 0.2, vel: 0.5, dur: 0.9 })
      vibe(s, M.F5, { at: 0.14, gain: 0.2, vel: 0.55, dur: 1.3 })
      vibe(s, M.A4, { at: 0.14, gain: 0.12, vel: 0.4, dur: 1.3 })
    },
    // All games: the shelf opens, a run up the pentatonic over the brush
    seeAll: s => {
      brush(s, { gain: 0.35, vel: 0.45 })
      ;[M.F4, M.G4, M.A4, M.C5, M.D5].forEach((m, i) => vibe(s, m, { at: 0.03 + i * 0.05, gain: 0.15, vel: 0.4 + i * 0.04, dur: 0.9, pan: -0.3 + i * 0.15 }))
      bass(s, M.F2, { at: 0.03, gain: 0.22, dur: 1.2 })
    },
    // a banner on All games: lighter than a box, the celesta on top
    bannerPick: s => {
      wood(s, 'blockHi', { gain: 0.24, vel: 0.45 })
      vibe(s, M.A4, { at: 0.03, gain: 0.16, vel: 0.45, dur: 0.9 })
      cel(s, M.C6, { at: 0.1, gain: 0.16, vel: 0.45, dur: 0.9 })
    },
    // the sixth character finds a room: the code's last step resolves into Fmaj9, a door opening onto the lamp
    codeFound: s => {
      bass(s, M.F2, { gain: 0.34, dur: 1.6 })
      roll(s, CHORDS.Fmaj9.vibes, { gain: 0.42, vel: 0.5, roll: 0.045, dur: 1.8 })
      cel(s, M.F6, { at: 0.22, gain: 0.16, vel: 0.45, dur: 1.4 })
      cel(s, M.C6, { at: 0.32, gain: 0.12, vel: 0.4, dur: 1.4 })
    },
    // no room with that code: a question left hanging (Dm, falling to the sixth), not a fail
    codeMissing: s => {
      wood(s, 'blockLo', { gain: 0.28, vel: 0.45 })
      vibe(s, M.D5, { at: 0.05, gain: 0.18, vel: 0.45, dur: 0.6 })
      vibe(s, M.A4, { at: 0.2, gain: 0.18, vel: 0.4, dur: 1.1 })
      bass(s, M.D2, { at: 0.2, gain: 0.2, dur: 1.0 })
    },
    // "you were in a room": a doorbell's two notes on the celesta, soft enough to ignore
    rejoinOffer: s => {
      cel(s, M.C6, { gain: 0.18, vel: 0.45, dur: 0.9 })
      cel(s, M.A5, { at: 0.24, gain: 0.18, vel: 0.42, dur: 1.4 })
      vibe(s, M.F4, { at: 0.24, gain: 0.08, vel: 0.3, dur: 1.4 })
    },
    // What's new pops: a quick celesta sparkle up the pentatonic over a held Bbmaj9 (something new, lifted)
    whatsNew: s => {
      ;[M.F5, M.G5, M.A5, M.C6, M.D6, M.F6].forEach((m, i) => cel(s, m, { at: i * 0.055, gain: 0.13, vel: 0.35 + i * 0.05, dur: 0.8, pan: -0.35 + i * 0.14 }))
      roll(s, CHORDS.Bbmaj9.vibes, { at: 0.05, gain: 0.26, vel: 0.35, roll: 0.06, dur: 1.6 })
    },

    // ── Open rooms ──
    roomsOpen: s => {
      brush(s, { gain: 0.32, vel: 0.4 })
      bass(s, M.D2, { at: 0.03, gain: 0.22, dur: 1.2 })
      roll(s, CHORDS.Dm9.vibes, { at: 0.04, gain: 0.3, vel: 0.4, roll: 0.05, dur: 1.4 })
    },
    // a ticket slides onto the board: someone's room just opened
    roomAppear: s => {
      wood(s, 'claves', { gain: 0.16, vel: 0.4 })
      cel(s, M.C6, { at: 0.03, gain: 0.15, vel: 0.42, dur: 0.9 })
      cel(s, M.F6, { at: 0.11, gain: 0.12, vel: 0.4, dur: 1.1 })
    },
    roomGone: s => {
      vibe(s, M.G4, { gain: 0.12, vel: 0.3, dur: 0.6 })
      vibe(s, M.D4, { at: 0.1, gain: 0.12, vel: 0.28, dur: 0.9 })
    },
    ticketPick: s => {
      wood(s, 'claves', { gain: 0.24, vel: 0.5 })
      vibe(s, M.C5, { at: 0.03, gain: 0.18, vel: 0.5, dur: 0.8 })
      vibe(s, M.G5, { at: 0.1, gain: 0.16, vel: 0.5, dur: 1.1 })
    },

    // ── into a room ──
    // a room made: the bass walks up to the chord and the celesta answers on top (the lid comes off the box)
    created: s => {
      ;[M.F2, M.A2, M.C3].forEach((m, i) => bass(s, m, { at: i * 0.11, gain: 0.3, dur: i === 2 ? 1.4 : 0.3 }))
      roll(s, CHORDS.Fmaj9.vibes, { at: 0.33, gain: 0.46, vel: 0.55, roll: 0.04, dur: 1.8 })
      ;[M.C6, M.E6, M.F6].forEach((m, i) => cel(s, m, { at: 0.4 + i * 0.07, gain: 0.13, vel: 0.45, dur: 1.4 }))
      brush(s, { at: 0.33, gain: 0.25, vel: 0.4 })
    },
    // walking into someone's room: Bbmaj9 settling onto F (a welcome, the plagal "come in")
    joined: s => {
      bass(s, M.Bb2 - 12, { gain: 0.28, dur: 0.5 })
      roll(s, CHORDS.Bbmaj9.vibes, { gain: 0.34, vel: 0.45, roll: 0.035, dur: 0.6 })
      bass(s, M.F2, { at: 0.32, gain: 0.32, dur: 1.4 })
      roll(s, CHORDS.Fmaj9.vibes, { at: 0.32, gain: 0.42, vel: 0.5, roll: 0.035, dur: 1.8 })
      cel(s, M.A5, { at: 0.42, gain: 0.13, vel: 0.42, dur: 1.4 })
    },
    // watching a game: pull up a chair, a hushed Dm9 and a celesta falling in the dark
    watch: s => {
      roll(s, CHORDS.Dm9.vibes, { gain: 0.3, vel: 0.35, roll: 0.07, dur: 1.8 })
      ;[M.A5, M.F5, M.D5].forEach((m, i) => cel(s, m, { at: 0.15 + i * 0.1, gain: 0.1, vel: 0.35, dur: 1 }))
      bass(s, M.D2, { at: 0.05, gain: 0.2, dur: 1.4 })
    },
    // back at Home from a game: the lamp's chord, slow, with the celesta's two notes from the rejoin bell turned upward
    homeAgain: s => {
      bass(s, M.F2, { gain: 0.26, dur: 2 })
      roll(s, CHORDS.Fmaj9.vibes, { gain: 0.32, vel: 0.4, roll: 0.09, dur: 2.2 })
      cel(s, M.A5, { at: 0.45, gain: 0.12, vel: 0.38, dur: 1.2 })
      cel(s, M.C6, { at: 0.62, gain: 0.12, vel: 0.38, dur: 1.6 })
    },
  },
  haptic: {
    tap: 'tap',
    back: 'tap',
    chip: 'select',
    boxPick: 'select',
    bannerPick: 'select',
    ticketPick: 'select',
    codeFound: 'confirm',
    codeMissing: 'fail',
    error: 'fail',
    created: 'success',
    joined: 'success',
  },
  categories: {
    ...Object.fromEntries(HOME_UI_CUES.map(c => [c, 'ui'])),
    ...Object.fromEntries(HOME_PLAY_CUES.map(c => [c, 'play'])),
    ...Object.fromEntries(HOME_SCORE_CUES.map(c => [c, 'score'])),
  },
  ambience: { lamplight: lamplightBed },
}

export default homePack
