// The DC Deck-Building Game: a comic-book orchestra. Brass stabs, timpani, pizzicato and harp, glockenspiel and celesta,
// choir pads, a theremin, a pitched "tonal crash". Never noise: every whoosh, zap and rip is a pitched sweep. Each set has
// its key: Base Bb major (heroic), Blackest Night C Phrygian (death), Justice League Dark E whole-tone (magic), War of Light
// G Lydian (the corps). The villains' and heroes' themes, the corps rings, the openings and the set tunes come from
// dcThemes.ts. Nothing here depends on hidden information: a deal, a discard, a topdeck and a shuffle always sound the
// same, and a card's type colours its sound only once it is face up for everyone.

import type { CueFn, SoundCategory, SoundPack } from '../types'
import type { Synth } from '../synth'
import {
  DC_BN_CUES, DC_CORPS, DC_COUNT_CUES, DC_JLD_CUES, DC_NEWS_CUES, DC_SCORE_CUES, DC_TABLE_CUES, DC_UI_CUES, DC_VARIANTS, DC_WOL_CUES,
  heroCue, ringCue, villainCue,
} from '../derive/dcCues'
import { DC_HERO_MOTIFS, DC_THEME_CUES, DC_VILLAIN_THEMES } from './dcThemes'
import { DC_WOL_SAMPLED, WOL } from './dcWol'
import {
  FIFTH, MAJ, MIN, N, P, brassStab, celesta, chordOf, choirPad, coin, crash, glass, glock, harpGl, heartbeat, knell, orchHit, pizz,
  ringCharge, rnd, siren, tek, theremin, timpRoll, tom, up, vibes, wah,
} from './dcKit'

const { C, Db, D, Eb, E, F, Gb, G, Ab, A, Bb, B } = P
const n = N

/** A glide of a sine: boing, rewind, power-down. */
const glide = (s: Synth, from: number, to: number, dur: number, g = 0.1, at = 0, vib?: [number, number]) =>
  s.tone({ freq: from, to, type: 'sine', dur, gain: g, at, attack: 0.01, vibrato: vib, wet: 0.3 })
/** A low brass note. */
const low = (s: Synth, f: number, at = 0, g = 0.1, dur = 0.5, attack = 0.03) => s.horn(f, { at, gain: g, dur, attack })
/** A "dun-dun-DAH" brass call and a timpani under it: the call to action. */
const dunDunDah = (s: Synth, root: number, g = 0.12, at = 0) => {
  low(s, root, at, g * 0.8, 0.22, 0.012)
  low(s, root, at + 0.2, g * 0.8, 0.22, 0.012)
  brassStab(s, chordOf(root * 2, MAJ), at + 0.42, g, 0.7)
  s.timp(root / 2, { at: at + 0.42, gain: g * 1.7, dur: 0.8 })
}
const WHOLE = [0, 2, 4, 6, 8, 10]
const wholeTone = (root: number, k: number) => up(root, WHOLE[((k % 6) + 6) % 6] + 12 * Math.floor(k / 6))

// ── the cues ───────────────────────────────────────────────────────────────────────────────────────────
const ui: Record<string, CueFn> = {
  tap: s => { pizz(s, n(Bb, 5), 0, 0.09); tek(s, 340, 0, 0.07) },
  press: s => { tek(s, 280, 0, 0.16); tek(s, 560, 0.005, 0.05) },
  select: s => { glock(s, n(Bb, 5), 0, 0.09, 0.5); glock(s, n(Eb, 6), 0.06, 0.09, 0.7) },
  unselect: s => { glock(s, n(Eb, 6), 0, 0.07, 0.4); glock(s, n(Bb, 5), 0.06, 0.07, 0.5) },
  cardOpen: s => { harpGl(s, [n(Bb, 4), n(D, 5), n(F, 5)], 0, 0.06, 0.09); vibes(s, n(Bb, 5), 0.12, 0.07); vibes(s, n(D, 6), 0.12, 0.05) },
  cardClose: s => { harpGl(s, [n(F, 5), n(D, 5)], 0, 0.06, 0.07); pizz(s, n(Bb, 4), 0.1, 0.08) },
  read: s => { glock(s, n(G, 5), 0, 0.08, 0.6); s.string(n(Bb, 4), { at: 0.05, gain: 0.07, bright: 0.5, dur: 0.6 }) },
  sheetOpen: s => harpGl(s, [n(Bb, 4), n(D, 5), n(F, 5), n(Bb, 5)], 0, 0.05, 0.09),
  sheetClose: s => { harpGl(s, [n(Bb, 5), n(F, 5), n(D, 5), n(Bb, 4)], 0, 0.045, 0.07); tek(s, 200, 0.18, 0.07) },
  tab: s => { tek(s, 440, 0, 0.12); s.fm(n(F, 5), { ratio: 4, index: 0.5, dur: 0.25, gain: 0.08 }) },
  page: s => { pizz(s, n(Bb, 4), 0, 0.09); pizz(s, n(Eb, 5), 0.07, 0.09) },
  menuOpen: s => { brassStab(s, [n(Bb, 3), n(F, 4)], 0, 0.1, 0.5); celesta(s, n(Bb, 5), 0.08, 0.08) },
  menuClose: s => { celesta(s, n(F, 5), 0, 0.07); celesta(s, n(Bb, 4), 0.07, 0.07); brassStab(s, [n(F, 3)], 0.1, 0.07, 0.3) },
  back: s => { pizz(s, n(F, 5), 0, 0.09); pizz(s, n(Bb, 4), 0.07, 0.09) },
  toggle: s => { glock(s, n(G, 5), 0, 0.08, 0.4); glock(s, n(D, 6), 0.07, 0.08, 0.6) },
  copy: s => coin(s, 0, 0.08),
  error: s => { low(s, n(Bb, 2), 0, 0.12, 0.35, 0.02); low(s, n(A, 2), 0.14, 0.11, 0.5, 0.02) },
  confirm: s => { s.timp(n(Bb, 2), { gain: 0.3, dur: 0.7 }); brassStab(s, [n(Bb, 3), n(F, 4)], 0.03, 0.14, 0.5) },
  ok: s => { celesta(s, n(Bb, 5), 0, 0.08); pizz(s, n(F, 5), 0.06, 0.08) },
  undo: s => { glide(s, 400, 900, 0.14, 0.08); glide(s, 900, 450, 0.14, 0.08, 0.14); pizz(s, n(F, 5), 0.28, 0.07) },
  playAll: s => { const t = timpRoll(s, n(Bb, 2), 6, 0, 0.12, 0.8, 0.2); brassStab(s, [n(Bb, 3), n(F, 4)], t, 0.12, 0.5) },
  playAllStop: s => { brassStab(s, [n(Bb, 3), n(Gb, 4)], 0, 0.1, 0.1); tek(s, 300, 0.02, 0.12) },
  endTurn: s => { s.timp(n(Bb, 2), { gain: 0.3, dur: 0.8 }); low(s, n(F, 2), 0.05, 0.12, 0.35, 0.02); low(s, n(Bb, 2), 0.3, 0.13, 0.7, 0.02) },
  look: s => { pizz(s, n(Bb, 4), 0, 0.09); pizz(s, n(F, 4), 0.08, 0.09) },
  callBack: s => { pizz(s, n(F, 4), 0, 0.09); pizz(s, n(Bb, 4), 0.08, 0.09) },
  seatTap: s => tek(s, 360, 0, 0.12),
  pickerOpen: s => { celesta(s, n(F, 6), 0, 0.06); celesta(s, n(A, 6), 0.05, 0.05); celesta(s, n(C, 7), 0.1, 0.05) },
  emoteSend: s => glide(s, 300, 900, 0.22, 0.1, 0, [24, 11]),
  chatSend: s => { s.bell(n(Bb, 6), { gain: 0.09, dur: 0.9, wet: 0.4 }) },
  kickVote: s => { low(s, n(Bb, 2), 0, 0.12, 0.6); low(s, n(Db, 3), 0.02, 0.1, 0.6) },
  coinCall: s => {
    s.fm(880, { ratio: 1.5, index: 3, dur: 0.18, to: 1050, gain: 0.1 }); s.fm(1050, { ratio: 1.5, index: 3, dur: 0.18, to: 800, gain: 0.1, at: 0.16 })
    s.fm(800, { ratio: 1.5, index: 2.5, dur: 0.4, to: 1000, gain: 0.09, at: 0.32 })
  },
  skip: s => harpGl(s, [n(D, 6), n(Bb, 5), n(F, 5)], 0, 0.035, 0.08),
  join: s => { pizz(s, n(Bb, 4), 0, 0.1); pizz(s, n(D, 5), 0.08, 0.1); pizz(s, n(F, 5), 0.16, 0.1) },
  leave: s => { pizz(s, n(F, 5), 0, 0.09); pizz(s, n(D, 5), 0.08, 0.09); pizz(s, n(Bb, 4), 0.16, 0.09) },
  startGame: s => { dunDunDah(s, n(Bb, 3), 0.15); glock(s, n(Bb, 6), 0.5, 0.08, 1.2); glock(s, n(F, 6), 0.6, 0.06, 1.2) },
  playAgain: s => { brassStab(s, [n(Bb, 3)], 0, 0.11, 0.3); brassStab(s, [n(F, 4)], 0.14, 0.12, 0.6); s.timp(n(Bb, 2), { at: 0.14, gain: 0.25 }) },
  call: s => { glock(s, n(Bb, 6), 0, 0.08, 0.8); glock(s, n(F, 6), 0.1, 0.08, 0.8) },
  // DC's own versions of the names every game has (no shared sound plays in DC): a panel sliding in and out, a toast,
  // a countdown beat and a clock tick, all in the orchestra's Bb
  sheetIn: s => { harpGl(s, [n(F, 4), n(Bb, 4), n(D, 5)], 0, 0.05, 0.08); s.fm(n(Bb, 5), { ratio: 3, index: 0.6, dur: 0.3, gain: 0.05, at: 0.12 }) },
  sheetOut: s => { harpGl(s, [n(D, 5), n(Bb, 4), n(F, 4)], 0, 0.045, 0.07); tek(s, 240, 0.14, 0.06) },
  toast: s => { vibes(s, n(D, 6), 0, 0.08, 0.9); celesta(s, n(Bb, 5), 0.07, 0.06, 0.7) },
  countdown: s => { s.timp(n(F, 2), { gain: 0.24, dur: 0.5 }); pizz(s, n(F, 5), 0, 0.08) },
  tick: s => tek(s, 900, 0, 0.06),
}

const table: Record<string, CueFn> = {
  zap: s => { s.fm(600, { to: 2600, ratio: 3, index: 4, dur: 0.22, gain: 0.12 }); s.bell(n(Bb, 6), { at: 0.1, gain: 0.07, dur: 0.9, wet: 0.4 }) },
  wham: s => { tom(s, n(Bb, 2), 0, 0.3); brassStab(s, chordOf(n(Bb, 2), [0, 3, 6]), 0.02, 0.13, 0.4) },
  zrakk: s => { s.fm(2800, { to: 260, ratio: 2.7, index: 5, dur: 0.32, gain: 0.12 }); crash(s, 700, 0.04, 0.07, 0.9) },
  klik: s => { s.fm(3300, { ratio: 5.3, index: 1, dur: 0.07, gain: 0.1, attack: 0.001 }); s.fm(2800, { ratio: 5.3, index: 1, dur: 0.08, gain: 0.1, at: 0.07, attack: 0.001 }); tek(s, 620, 0.01, 0.08) },
  fwump: s => { s.timp(n(Bb, 1), { gain: 0.38, dur: 1 }); s.pad([n(Bb, 2), n(F, 3)], { dur: 1.2, gain: 0.1, attack: 0.5, bright: 0.2, wet: 0.5 }) },
  punch: s => { tom(s, n(Eb, 2), 0, 0.32); tek(s, 420, 0, 0.1) },
  cardLand: s => { pizz(s, n(Bb, 4), 0, 0.1); tek(s, 220, 0, 0.07) },
  cardFly: s => { s.tone({ freq: 300, to: 900, type: 'triangle', dur: 0.2, gain: 0.07, attack: 0.04, wet: 0.3 }); pizz(s, n(Bb, 5), 0.18, 0.07) },
  powerTag: s => { [n(Bb, 5), n(D, 6), n(F, 6), n(Bb, 6)].forEach((f, i) => glock(s, f, i * 0.05, 0.08, 0.6)) },
  powerLand: s => { s.bell(n(Bb, 5), { gain: 0.1, dur: 0.9, wet: 0.35 }); glock(s, n(F, 6), 0.03, 0.08, 0.6); coin(s, 0.05, 0.04, 3000) },
  bonus: s => { brassStab(s, [n(Bb, 3)], 0, 0.1, 0.25); brassStab(s, [n(F, 4)], 0.1, 0.12, 0.5) },
  tagPop: s => glock(s, n(F, 6), 0, 0.06, 0.4),
  deal: s => { pizz(s, n(Bb, 4), 0, 0.09); tek(s, 500, 0, 0.05) },
  discard: s => { pizz(s, n(Bb, 4), 0, 0.09); pizz(s, n(F, 4), 0.06, 0.08); pizz(s, n(Bb, 3), 0.12, 0.08); tom(s, n(Bb, 2), 0.12, 0.12) },
  topdeck: s => { tek(s, 700, 0, 0.1); glide(s, 600, 950, 0.07, 0.05) },
  sweep: s => harpGl(s, [n(Bb, 6), n(G, 6), n(F, 6), n(D, 6), n(C, 6), n(Bb, 5)], 0, 0.05, 0.08),
  shuffle: s => {
    for (let i = 0; i < 8; i++) tek(s, i % 2 ? 520 : 420, i * 0.045, 0.07, i % 2 ? 0.3 : -0.3)
    ;[n(F, 6), n(Bb, 6), n(D, 7)].forEach((f, i) => glock(s, f, 0.4 + i * 0.06, 0.06, 0.6))
  },
  refill: s => { s.fm(n(F, 5), { ratio: 4, index: 0.7, dur: 0.3, gain: 0.09 }); s.bell(n(Bb, 6), { at: 0.04, gain: 0.05, dur: 0.6, wet: 0.4 }) },
  reflow: s => s.string(n(F, 3), { gain: 0.06, bright: 0.3, dur: 0.8 }),
  undoSeen: s => { glide(s, 700, 380, 0.16, 0.05); pizz(s, n(F, 4), 0.14, 0.05) },
  kicked: s => { low(s, n(Bb, 2), 0, 0.11, 0.35); low(s, n(Gb, 2), 0.15, 0.11, 0.6) },
  chipPop: s => glock(s, n(D, 6), 0, 0.05, 0.35),
  kaChing: s => { coin(s, 0, 0.1, 2200); coin(s, 0.1, 0.09, 2700); [n(G, 6), n(Bb, 6), n(D, 7), n(G, 7)].forEach((f, i) => glock(s, f, 0.2 + i * 0.05, 0.07, 0.6)) },
  stamp: s => { s.timp(n(Bb, 2), { gain: 0.35, dur: 0.6 }); brassStab(s, [n(Bb, 3), n(F, 4)], 0.02, 0.1, 0.25) },
  whoom: s => { low(s, n(Bb, 2), 0, 0.12, 1.2, 0.4); glide(s, 90, 38, 0.8, 0.16, 0.3) },
  ugh: s => { wah(s, 310, 290, 0, 0.2); wah(s, 290, 262, 0.24, 0.2); wah(s, 262, 175, 0.5, 0.6, 0.12) },
  rrrip: s => { s.swept({ from: 3200, to: 280, dur: 0.22, type: 'sawtooth', freq: 140, q: 8, gain: 0.16 }); tom(s, n(F, 2), 0.1, 0.18) },
  entomb: s => knell(s, n(C, 3), 0, 0.1, 2),
  pow: s => orchHit(s, n(Bb, 3), [0, 3, 7, 10], 0, 0.17),
  incoming: s => {
    ;[0, 0.45].forEach(t => {
      s.tone({ freq: n(Bb, 3), to: n(E, 4), type: 'sawtooth', dur: 0.4, gain: 0.08, at: t, attack: 0.05, wet: 0.3 })
      s.tone({ freq: n(Bb, 3) * 1.006, to: n(E, 4) * 1.006, type: 'sawtooth', dur: 0.4, gain: 0.06, at: t, attack: 0.05 })
    })
    s.timp(n(Bb, 2), { gain: 0.22 })
  },
  clang: s => { s.metal(n(Ab, 5), { gain: 0.12, dur: 1.1, partials: [[1, 1], [1.59, 0.8], [2.14, 0.6], [2.92, 0.45], [4.1, 0.3]], attack: 0.001 }); tom(s, n(Ab, 2), 0, 0.24) },
  oof: s => { tom(s, n(F, 2), 0, 0.3); low(s, n(Bb, 2), 0.02, 0.1, 0.2, 0.01) },
  hitYou: s => { tom(s, n(F, 2), 0, 0.32); low(s, n(Bb, 2), 0.02, 0.1, 0.2, 0.01); s.timp(n(Bb, 1), { at: 0.05, gain: 0.34, dur: 0.9 }) },
  kaBoom: s => { const t = timpRoll(s, n(Bb, 2), 8, 0, 0.1, 0.84, 0.26); orchHit(s, n(Bb, 3), [0, 4, 7, 12], t, 0.2, 1.1); crash(s, n(Bb, 5), t, 0.12, 2.2); [n(Bb, 5), n(D, 6), n(F, 6), n(Bb, 6), n(D, 7)].forEach((f, i) => glock(s, f, t + 0.1 + i * 0.07, 0.07, 1)) },
  boom: s => { s.timp(n(Bb, 1), { gain: 0.4, dur: 1.2 }); s.timp(n(F, 2), { at: 0.06, gain: 0.3 }); crash(s, 330, 0.02, 0.1, 1.6); low(s, n(Bb, 2), 0.02, 0.1, 0.7) },
  turnPass: s => { pizz(s, n(F, 4), 0, 0.08); low(s, n(Bb, 2), 0.04, 0.07, 0.4, 0.05) },
  frozen: s => { [n(Bb, 6), n(Ab, 6), n(F, 6)].forEach((f, i) => glass(s, f, i * 0.05, 0.06, 0.9)); s.fm(3200, { ratio: 2.3, index: 1.5, dur: 0.4, gain: 0.05, at: 0.1 }) },
  thawed: s => { harpGl(s, [n(Bb, 4), n(D, 5), n(F, 5)], 0, 0.07, 0.09); low(s, n(Bb, 3), 0.1, 0.08, 0.6, 0.12) },
  discFlip: s => tek(s, 820, 0, 0.09),
  tuck: s => { s.tone({ freq: n(Bb, 2), to: n(Eb, 2), type: 'sawtooth', dur: 0.4, gain: 0.08, attack: 0.04, vibrato: [4, 14], wet: 0.2 }) },
  untuck: s => { s.tone({ freq: n(Eb, 2), to: n(Bb, 2), type: 'sawtooth', dur: 0.4, gain: 0.08, attack: 0.04, vibrato: [4, 14], wet: 0.2 }) },
  cardShown: s => { [n(Bb, 5), n(D, 6), n(F, 6)].forEach((f, i) => s.bell(f, { at: i * 0.1, gain: 0.08, dur: 1, wet: 0.45 })); s.timp(n(Bb, 2), { at: 0.2, gain: 0.2 }) },
  location: s => { s.pad([n(Bb, 2), n(F, 3), n(D, 4)], { dur: 1.2, gain: 0.1, attack: 0.5, bright: 0.3, wet: 0.6 }); s.timp(n(F, 2), { at: 0.4, gain: 0.2 }) },
  answered: s => glock(s, n(G, 6), 0, 0.07, 0.4),
  yourTurn: s => dunDunDah(s, n(Bb, 3), 0.12),
}

const news: Record<string, CueFn> = {
  newsHit: s => { brassStab(s, [n(Bb, 3), n(F, 4), n(Bb, 4)], 0, 0.15, 0.4); brassStab(s, [n(Bb, 3), n(F, 4), n(Bb, 4)], 0.18, 0.15, 0.7); s.timp(n(Bb, 2), { gain: 0.3, dur: 0.8 }); glock(s, n(F, 6), 0.2, 0.05, 0.8) },
  newsItem: s => { brassStab(s, [n(F, 3), n(Bb, 3)], 0, 0.08, 0.3); s.timp(n(Bb, 2), { gain: 0.15, dur: 0.5 }); glock(s, n(D, 6), 0.12, 0.05, 0.5) },
  notAScratch: s => { [n(Bb, 3), n(D, 4), n(F, 4), n(Bb, 4)].forEach((f, i) => brassStab(s, [f], i * 0.12, 0.13, i === 3 ? 1.1 : 0.3)); s.bell(n(Bb, 6), { at: 0.5, gain: 0.1, dur: 1.6, wet: 0.5 }) },
  recap: s => { [n(Bb, 3), n(D, 4), n(F, 4)].forEach((f, i) => brassStab(s, [f], i * 0.14, 0.1, 0.3)); pizz(s, n(Bb, 5), 0.45, 0.09) },
  recapTag: s => glock(s, n(D, 6), 0, 0.06, 0.4),
  ownPill: s => { glock(s, n(Bb, 5), 0, 0.07, 0.6); glock(s, n(F, 6), 0.05, 0.07, 0.6) },
  shownTop: s => { s.bell(n(Bb, 5), { gain: 0.09, dur: 1.2, wet: 0.5 }); s.bell(n(F, 6), { at: 0.08, gain: 0.07, dur: 1.2, wet: 0.5 }); s.timp(n(Bb, 2), { at: 0.1, gain: 0.18 }) },
  shownHands: s => { brassStab(s, [n(F, 3), n(A, 3), n(C, 4)], 0, 0.1, 0.45); brassStab(s, [n(Bb, 3), n(D, 4), n(F, 4)], 0.4, 0.12, 0.8); s.timp(n(Bb, 2), { at: 0.4, gain: 0.22 }) },
  yourCardPlayed: s => { [n(D, 6), n(F, 6), n(A, 6)].forEach((f, i) => s.bell(f, { at: i * 0.07, gain: 0.07, dur: 1, wet: 0.45 })) },
  emote: s => glide(s, 420, 720, 0.14, 0.08, 0, [14, 12]),
  chat: s => { s.bell(n(F, 6), { gain: 0.08, dur: 0.8, wet: 0.4 }) },
}

// Blackest Night: C Phrygian with a tritone. Death: knells, glass, a heartbeat.
const bn: Record<string, CueFn> = {
  rise: s => { glide(s, 65, 520, 1, 0.12); choirPad(s, [n(C, 3), n(G, 3), n(Db, 4)], 0.1, 1.4, 0.08, 0.3); s.bell(n(G, 5), { at: 0.8, gain: 0.08, dur: 1.6, wet: 0.6 }) },
  madness: s => {
    brassStab(s, [n(C, 3), n(Gb, 3)], 0, 0.14, 0.5)
    s.fm(n(C, 4), { ratio: 1.41, index: 3, dur: 0.5, gain: 0.07 }); s.fm(n(C, 4) * 1.03, { ratio: 1.41, index: 3, dur: 0.5, gain: 0.06 })
    ;[0.05, 0.11, 0.2, 0.26, 0.37].forEach((t, i) => tek(s, 500 + (i % 3) * 140, t, 0.08, i % 2 ? 0.4 : -0.4))
  },
  haunt: s => { glass(s, n(G, 4), 0, 0.09, 1.4); theremin(s, n(G, 4), 0.15, 1.2, 0.08, n(Db, 5)) },
  fallen: s => { [n(Db, 4), n(Ab, 3), n(F, 3), n(C, 3)].forEach((f, i) => s.bell(f, { at: i * 0.22, gain: 0.1, dur: 2, wet: 0.6 })); s.timp(n(C, 2), { at: 0.66, gain: 0.3, dur: 1 }) },
  reborn: s => { choirPad(s, chordOf(n(C, 4), [0, 4, 7, 12]), 0, 1.6, 0.12, 0.6); [n(C, 6), n(E, 6), n(G, 6)].forEach((f, i) => s.bell(f, { at: 0.3 + i * 0.08, gain: 0.07, dur: 1.4, wet: 0.5 })) },
  restored: s => {
    s.fm(n(C, 3), { ratio: 2, index: 2.5, dur: 0.9, attack: 0.8, gain: 0.11, wet: 0.5, decayIndex: false })
    ;[0, 4, 7, 12].forEach((k, i) => glock(s, up(n(C, 5), k), 0.9 + i * 0.07, 0.08, 1))
  },
  surveil: s => { glass(s, n(G, 5), 0, 0.07, 0.8); glass(s, n(Db, 6), 0.1, 0.06, 0.8); glass(s, n(Ab, 5), 0.2, 0.07, 0.9) },
  toPile: s => { pizz(s, n(Db, 5), 0, 0.07); pizz(s, n(Ab, 4), 0.06, 0.07); pizz(s, n(F, 4), 0.12, 0.06) },
  risePay: s => { s.pad([n(Eb, 3), n(G, 3), n(Bb, 3)], { dur: 0.7, gain: 0.1, attack: 0.05, bright: 0.5, wet: 0.5 }); s.timp(n(C, 2), { gain: 0.2 }) },
  cryptOpen: s => { knell(s, n(C, 3), 0, 0.1, 2.4); glass(s, n(Db, 5), 0.3, 0.07, 1.6) },
}

// Justice League Dark: E whole-tone / Dorian. Magic: celesta, organ, theremin.
const E3 = n(E, 3)
const jld: Record<string, CueFn> = {
  ommm: s => { choirPad(s, [n(E, 2), n(B, 2), n(E, 3)], 0, 2.4, 0.12, 0.2); s.organ([n(E, 2), n(B, 2)], { dur: 2.4, gain: 0.1, attack: 1, tremolo: 0.3 }) },
  seal: s => {
    for (let k = 0; k < 5; k++) celesta(s, wholeTone(n(E, 5), k), k * 0.06, 0.07, 0.9)
    s.metal(n(E, 3), { at: 0.3, gain: 0.07, dur: 1.4, partials: [[1, 1], [1.47, 0.8], [2.09, 0.6], [2.57, 0.4]], wet: 0.6 })
  },
  surge: s => { theremin(s, n(E, 4), 0, 1, 0.09, n(E, 5)); s.organ(chordOf(E3, [0, 7, 12]), { at: 0.5, dur: 1, gain: 0.1, attack: 0.3 }) },
  returned: s => { s.metal(n(E, 3), { gain: 0.06, dur: 1, partials: [[1, 1], [1.47, 0.8], [2.09, 0.6]], wet: 0.6 }); for (let k = 4; k >= 0; k--) celesta(s, wholeTone(n(E, 5), k), 0.25 + (4 - k) * 0.06, 0.07, 0.9) },
  blegh: s => theremin(s, n(Gb, 4), 0, 0.9, 0.1, n(A, 3)),
  sealToast: s => { celesta(s, n(Ab, 5), 0, 0.08); s.bell(n(E, 6), { at: 0.08, gain: 0.07, dur: 1.4, wet: 0.5 }) },
  zone: s => { s.organ(chordOf(E3, [0, 7, 14]), { dur: 1.4, gain: 0.11, attack: 0.7, tremolo: 0.2 }) },
}

// War of Light: G Lydian. Each corps is a chord colour.
const wol: Record<string, CueFn> = {
  called: s => ringCharge(s, n(G, 4), [4, 7, 11], 0, 0.1, 1),
  knockedOut: s => { s.fm(900, { to: 70, ratio: 2, index: 3, dur: 0.7, gain: 0.12 }); ;[0.2, 0.3, 0.38, 0.44].forEach((t, i) => tek(s, 600 - i * 80, t, 0.08)); low(s, n(G, 2), 0.2, 0.1, 0.6) },
  lineupSweep: s => { harpGl(s, [n(D, 6), n(B, 5), n(G, 5), n(D, 5), n(B, 4)], 0, 0.07, 0.06); glass(s, n(G, 5), 0.1, 0.05, 1.4) },
  undying: s => { [n(C, 4), n(Db, 4), n(D, 4), n(Eb, 4)].forEach((f, i) => glass(s, f, i * 0.13, 0.07, 0.9)); knell(s, n(C, 2), 0.1, 0.06, 1.6) },
  crownPop: s => glock(s, n(D, 6), 0, 0.06, 0.4),
  tide: s => { [n(B, 5), n(E, 6), n(Gb, 6)].forEach((f, i) => s.bell(f, { at: i * 0.07, gain: 0.07, dur: 1.2, wet: 0.5 })) },
  delirium: s => { s.pad([n(A, 3), n(B, 3), n(Db, 4)], { dur: 0.9, gain: 0.1, attack: 0.1, bright: 0.5, wet: 0.5 }); glock(s, n(Db, 6), 0.1, 0.05, 0.6) },
  devour: s => { low(s, n(G, 2), 0, 0.12, 0.6, 0.04); low(s, n(Db, 3), 0.02, 0.1, 0.6, 0.04); tom(s, n(G, 2), 0.04, 0.2) },
  resurrect: s => { choirPad(s, chordOf(n(G, 4), [0, 7, 12, 16]), 0, 1.4, 0.11, 0.7); glock(s, n(G, 6), 0.4, 0.06, 1) },
  dredge: s => knell(s, n(G, 2), 0, 0.1, 2.2),
}

const count: Record<string, CueFn> = {
  countGroup: s => { pizz(s, n(F, 5), 0, 0.09); glock(s, n(Bb, 6), 0.02, 0.06, 0.5) },
  countPaid: s => { s.bell(n(D, 6), { gain: 0.1, dur: 1.2, wet: 0.45 }); coin(s, 0.07, 0.06, 2800) },
  leadChange: s => { [n(Bb, 4), n(D, 5), n(F, 5), n(Bb, 5)].forEach((f, i) => pizz(s, f, i * 0.05, 0.09)) },
  countVillains: s => { s.timp(n(Bb, 2), { gain: 0.3, dur: 0.9 }); brassStab(s, chordOf(n(Bb, 2), MIN), 0.03, 0.13, 0.6) },
  // Short end stings, DC's own (the long endings are the youWin / theyWin scores): a brass fanfare, a falling minor
  // horn line, and an even fifth for a tie
  win: s => { dunDunDah(s, n(Bb, 3), 0.13); glock(s, n(Bb, 6), 0.45, 0.07, 1.2); glock(s, n(D, 7), 0.55, 0.06, 1.2) },
  lose: s => { low(s, n(F, 3), 0, 0.1, 0.4); low(s, n(Db, 3), 0.25, 0.1, 0.4); low(s, n(Bb, 2), 0.5, 0.11, 0.9); s.timp(n(Bb, 1), { at: 0.5, gain: 0.25, dur: 1 }) },
  draw: s => { brassStab(s, chordOf(n(Bb, 3), FIFTH), 0, 0.11, 0.8); harpGl(s, [n(Bb, 4), n(F, 5), n(Bb, 5)], 0.15, 0.06, 0.07) },
}

// ── the scores (all scenes) ───────────────────────────────────────────────────────────────────────────
const score: Record<string, CueFn> = {
  heroesDealt: s => { const t = timpRoll(s, n(Bb, 2), 7, 0, 0.13, 0.88, 0.2); brassStab(s, chordOf(n(Bb, 3), MAJ), t, 0.15, 0.9); brassStab(s, chordOf(n(F, 4), FIFTH), t + 0.25, 0.12, 1); s.timp(n(Bb, 2), { at: t, gain: 0.3, dur: 1 }); glock(s, n(Bb, 6), t + 0.3, 0.07, 1.4) },
  draftOpen: s => { for (let i = 0; i < 4; i++) { brassStab(s, [i % 2 ? n(F, 3) : n(Bb, 2)], i * 0.3, 0.1, 0.25); pizz(s, n(i % 2 ? D : F, 5), i * 0.3 + 0.15, 0.08) } ; brassStab(s, chordOf(n(Bb, 3), MAJ), 1.2, 0.12, 0.7) },
  blackLantern: s => {
    choirPad(s, [n(C, 2), n(Eb, 3), n(G, 3)], 0, 3, 0.12, 0.15); knell(s, n(C, 3), 0.2, 0.1, 3)
    ;[1.2, 1.9, 2.5].forEach(t => heartbeat(s, t, 0.2)); heartbeat(s, 3.0, 0.1)
  },
  transform: s => { s.organ(chordOf(n(E, 3), [0, 7]), { dur: 2.2, gain: 0.1, attack: 0.6, tremolo: 0.3 }); theremin(s, n(E, 4), 0.3, 1.6, 0.08, n(E, 5)); for (let k = 0; k < 6; k++) s.string(wholeTone(n(E, 4), k), { at: 0.2 + k * 0.18, gain: 0.07, bright: 0.5, dur: 1.4 }) },
  revert: s => { s.organ(chordOf(n(E, 3), [0, 7]), { dur: 2.2, gain: 0.1, attack: 0.3, tremolo: 0.3 }); theremin(s, n(E, 5), 0.2, 1.6, 0.08, n(E, 4)); for (let k = 5; k >= 0; k--) s.string(wholeTone(n(E, 4), k), { at: 0.2 + (5 - k) * 0.18, gain: 0.07, bright: 0.5, dur: 1.4 }) },
  drumroll: s => { timpRoll(s, n(Bb, 2), 14, 0, 0.2, 0.86, 0.22); timpRoll(s, n(F, 2), 14, 0.05, 0.2, 0.86, 0.1) },
  youWin: s => {
    brassStab(s, chordOf(n(Bb, 3), MAJ), 0, 0.17, 0.5); brassStab(s, chordOf(n(Eb, 4), MAJ), 0.35, 0.17, 0.5); brassStab(s, chordOf(n(F, 4), MAJ), 0.7, 0.17, 0.5)
    brassStab(s, chordOf(n(Bb, 3), [0, 4, 7, 12]), 1.05, 0.2, 2.2); s.timp(n(Bb, 2), { at: 1.05, gain: 0.34, dur: 1.4 }); crash(s, n(Bb, 5), 1.05, 0.12, 2.6)
    choirPad(s, chordOf(n(Bb, 3), [0, 4, 7, 14]), 1.1, 2.6, 0.12, 0.6)
    ;[n(Bb, 5), n(D, 6), n(F, 6), n(Bb, 6), n(D, 7)].forEach((f, i) => glock(s, f, 1.15 + i * 0.1, 0.08, 1.4))
  },
  theyWin: s => {
    brassStab(s, chordOf(n(D, 3), MIN), 0, 0.14, 0.9); brassStab(s, chordOf(n(A, 2), [0, 7, 12]), 0.9, 0.13, 0.7)
    brassStab(s, chordOf(n(Bb, 2), MAJ), 1.6, 0.15, 1.8); s.timp(n(Bb, 2), { at: 1.6, gain: 0.3, dur: 1.4 }); choirPad(s, chordOf(n(Bb, 3), MAJ), 1.6, 2, 0.1, 0.4); s.bell(n(D, 6), { at: 1.9, gain: 0.07, dur: 2, wet: 0.6 })
  },
  endTheme: s => { [n(Bb, 4), n(D, 5), n(F, 5), n(D, 5), n(Bb, 4)].forEach((f, i) => { s.string(f, { at: i * 0.4, gain: 0.08, bright: 0.4, dur: 1.4 }) }); choirPad(s, chordOf(n(Bb, 3), MAJ), 0.2, 2.4, 0.09, 0.3); glock(s, n(Bb, 6), 2, 0.06, 1.6) },
}

// ── set variants (name@set): the same action in the set's own voice ───────────────────────────────────
const variants: Record<string, CueFn> = {
  // Justice League Dark: celesta and whole-tone strings
  'tap@jld': s => { celesta(s, wholeTone(n(E, 5), 1), 0, 0.07, 0.5); tek(s, 340, 0, 0.06) },
  'deal@jld': s => { s.string(wholeTone(n(E, 4), 2), { gain: 0.08, bright: 0.8, dur: 0.3 }); tek(s, 520, 0, 0.04) },
  'refill@jld': s => { celesta(s, n(Ab, 5), 0, 0.08, 0.5); s.bell(n(E, 6), { at: 0.05, gain: 0.05, dur: 0.6, wet: 0.5 }) },
  'cardFly@jld': s => { s.tone({ freq: 350, to: 1000, type: 'sine', dur: 0.24, gain: 0.07, attack: 0.05, vibrato: [18, 9], wet: 0.4 }); celesta(s, n(Bb, 5), 0.2, 0.06, 0.5) },
  'powerLand@jld': s => { celesta(s, n(E, 5), 0, 0.09, 0.8); s.bell(n(Ab, 5), { at: 0.03, gain: 0.07, dur: 1, wet: 0.45 }) },
  'yourTurn@jld': s => { celesta(s, n(E, 5), 0, 0.09); celesta(s, n(Gb, 5), 0.2, 0.09); celesta(s, n(Ab, 5), 0.4, 0.1, 1.4); s.organ(chordOf(n(E, 3), [0, 7]), { at: 0.4, dur: 1.2, gain: 0.1, attack: 0.1 }) },
  'turnPass@jld': s => { celesta(s, n(Bb, 5), 0, 0.07); theremin(s, n(E, 4), 0.05, 0.5, 0.05, n(Ab, 3)) },
  'shuffle@jld': s => { for (let i = 0; i < 8; i++) tek(s, i % 2 ? 560 : 440, i * 0.045, 0.06); for (let k = 0; k < 6; k++) celesta(s, wholeTone(n(E, 5), k), 0.38 + k * 0.05, 0.05, 0.6) },
  'sheetOpen@jld': s => harpGl(s, [0, 1, 2, 3].map(k => wholeTone(n(E, 4), k * 1)), 0, 0.05, 0.09),
  // Blackest Night: Phrygian, bells and glass
  'yourTurn@bn': s => { low(s, n(C, 3), 0, 0.1, 0.25, 0.012); low(s, n(C, 3), 0.2, 0.1, 0.25, 0.012); brassStab(s, [n(C, 4), n(Db, 4), n(G, 4)], 0.42, 0.12, 0.7); s.timp(n(C, 2), { at: 0.42, gain: 0.3, dur: 0.9 }) },
  'deal@bn': s => { pizz(s, n(Db, 4), 0, 0.09); tek(s, 480, 0, 0.05) },
  'powerLand@bn': s => { s.bell(n(G, 5), { gain: 0.1, dur: 1, wet: 0.45 }); glass(s, n(Db, 6), 0.03, 0.05, 0.6) },
  'turnPass@bn': s => { pizz(s, n(Ab, 3), 0, 0.08); low(s, n(C, 2), 0.04, 0.07, 0.4, 0.05) },
  'shuffle@bn': s => { for (let i = 0; i < 8; i++) tek(s, i % 2 ? 500 : 400, i * 0.045, 0.07); glass(s, n(G, 5), 0.4, 0.06, 0.8); glass(s, n(Db, 6), 0.46, 0.05, 0.8) },
  // War of Light: FM ring tones in G Lydian
  'yourTurn@wol': s => { s.fm(n(G, 3), { ratio: 2, index: 2, dur: 0.3, gain: 0.1 }); s.fm(n(G, 3), { ratio: 2, index: 2, dur: 0.3, gain: 0.1, at: 0.2 }); brassStab(s, chordOf(n(G, 3), [0, 4, 7, 11]), 0.42, 0.12, 0.7); s.timp(n(G, 2), { at: 0.42, gain: 0.3, dur: 0.9 }) },
  'powerLand@wol': s => { s.fm(n(G, 5), { ratio: 3, index: 2, dur: 0.7, gain: 0.1, wet: 0.4 }); s.bell(n(D, 6), { at: 0.03, gain: 0.06, dur: 0.9, wet: 0.45 }) },
  'deal@wol': s => { s.fm(n(D, 5), { ratio: 3, index: 1, dur: 0.2, gain: 0.08 }); tek(s, 520, 0, 0.04) },
  'turnPass@wol': s => { s.fm(n(D, 5), { ratio: 2, index: 1.5, dur: 0.3, gain: 0.07 }); low(s, n(G, 2), 0.04, 0.07, 0.4, 0.05) },
}

// ── ambience beds (no noise: tones only, at most four steady voices) ──────────────────────────────────
type Stop = () => void
/** A steady tone with a smooth (sine) swell: a drone that breathes. */
function drone(s: Synth, freq: number, gain: number, type: OscillatorType = 'sine', lfo?: { rate: number; depth: number }): Stop {
  const { ctx } = s
  const osc = ctx.createOscillator(), g = ctx.createGain()
  osc.type = type; osc.frequency.value = s.hz(freq); g.gain.value = gain * s.gain
  osc.connect(g)
  let l: OscillatorNode | null = null
  if (lfo) {
    l = ctx.createOscillator(); const lg = ctx.createGain()
    l.type = 'sine'; l.frequency.value = lfo.rate; lg.gain.value = gain * s.gain * lfo.depth
    l.connect(lg).connect(g.gain); l.start()
  }
  s.route(g, { wet: 0.5 })
  osc.start()
  return () => { try { osc.stop() } catch { /* stopped */ } try { l?.stop() } catch { /* stopped */ } }
}
/** Call fn at random gaps of lo..hi seconds until stopped. */
function every(lo: number, hi: number, fn: () => void): Stop {
  let id = 0
  const tick = () => { id = window.setTimeout(() => { if (!document.hidden) fn(); tick() }, rnd(lo, hi) * 1000) }
  tick()
  return () => window.clearTimeout(id)
}
const pan = () => rnd(-0.7, 0.7)

const gotham = (s: Synth): Stop => {
  const stops: Stop[] = [drone(s, n(Bb, 1), 0.05, 'sine', { rate: 0.12, depth: 0.4 }), drone(s, n(F, 2), 0.03, 'sine', { rate: 0.09, depth: 0.5 }), drone(s, n(Bb, 2) * 1.004, 0.012, 'triangle', { rate: 0.07, depth: 0.5 })]
  stops.push(every(18, 30, () => {
    const r = Math.random()
    if (r < 0.45) { s.bell(n(Bb, 3), { gain: 0.05, dur: 3, wet: 0.95, pan: pan() }); s.bell(n(Bb, 3), { at: 3.5, gain: 0.035, dur: 3, wet: 0.95, pan: pan() }) }
    else if (r < 0.9) siren(s, 0, 3.2, 0.018, 520, 700)
    else { const t = [n(F, 4), n(Gb, 4), n(F, 4), n(D, 4)]; t.forEach((f, i) => s.tone({ freq: f, type: 'sawtooth', dur: i === 3 ? 1.2 : 0.5, gain: 0.014, at: i * 0.6, attack: 0.08, vibrato: [f * 0.01, 5], wet: 0.9 })) }
  }))
  return () => stops.forEach(f => f())
}
const crypt = (s: Synth): Stop => {
  const stops: Stop[] = [drone(s, n(C, 2), 0.05, 'sine', { rate: 0.1, depth: 0.35 }), drone(s, n(Db, 2), 0.03, 'sine', { rate: 0.13, depth: 0.5 })]
  stops.push(every(5, 7, () => heartbeat(s, 0, 0.05, 55)))
  stops.push(every(10, 14, () => glass(s, [n(Db, 5), n(G, 5), n(Ab, 5), n(Eb, 5)][(Math.random() * 4) | 0], 0, 0.03, 2.4, pan())))
  return () => stops.forEach(f => f())
}
const mystery = (s: Synth): Stop => {
  const stops: Stop[] = [drone(s, n(E, 2), 0.04, 'triangle', { rate: 5.5, depth: 0.2 }), drone(s, n(B, 2), 0.025, 'triangle', { rate: 5.2, depth: 0.2 }), drone(s, n(E, 3), 0.01, 'sine', { rate: 0.08, depth: 0.5 })]
  stops.push(every(13, 17, () => { for (let k = 0; k < 6; k++) celesta(s, wholeTone(n(E, 5), k), k * 0.35, 0.028, 1.6, pan()) }))
  stops.push(every(22, 28, () => theremin(s, n(Gb, 4), 0, 2.2, 0.03, n(Eb, 4), pan())))
  return () => stops.forEach(f => f())
}
const CORPS_CHORDS: Record<string, number[]> = {
  green: [0, 4, 7, 11], yellow: [0, 6], red: [0, 3, 7], blue: [0, 4, 7, 11, 16], violet: [0, 4, 7, 11, 14], orange: [0, 1, 2], indigo: [0, 2, 4, 6], black: [0, 1], white: [0, 12, 19],
}
const lantern = (s: Synth): Stop => {
  // G1, D2, G2: the bed sits on War of Light's G pedal (it was 60/120/180 Hz, between Bb and B, rubbing every G Lydian cue)
  const stops: Stop[] = [drone(s, n(G, 1), 0.035, 'sine', { rate: 0.2, depth: 0.5 }), drone(s, n(D, 2), 0.025, 'sine', { rate: 0.2, depth: 0.5 }), drone(s, n(G, 2), 0.015, 'sine', { rate: 0.2, depth: 0.5 })]
  let i = 0
  stops.push(every(12, 16, () => {
    const corps = DC_CORPS[i++ % DC_CORPS.length]
    ringCharge(s, n(G, 4), CORPS_CHORDS[corps], 0, 0.03, 2.2)
  }))
  stops.push(every(55, 80, () => { [n(G, 4), n(B, 4), n(D, 5), n(G, 5)].forEach((f, k) => s.fm(f, { ratio: 2, index: 1.5, dur: 1.4, gain: 0.025, at: k * 0.3, wet: 0.8 })) }))
  return () => stops.forEach(f => f())
}

// ── levels, categories, scenes ────────────────────────────────────────────────────────────────────────
const TICKS = ['tap', 'tick', 'press', 'select', 'unselect', 'tab', 'page', 'back', 'toggle', 'copy', 'read', 'seatTap', 'discFlip', 'tagPop', 'chipPop', 'answered', 'deal', 'topdeck', 'reflow', 'recapTag', 'cardLand', 'cardFly', 'refill', 'countGroup', 'skip', 'look', 'callBack', 'crownPop', 'emote', 'chat', 'chatSend', 'emoteSend']
const WORDS = ['zap', 'wham', 'zrakk', 'klik', 'fwump', 'punch', 'kaChing', 'stamp', 'whoom', 'ugh', 'rrrip', 'pow', 'clang', 'oof', 'kaBoom', 'boom', 'frozen', 'thawed', 'blegh', 'seal', 'surge', 'rise', 'madness', 'haunt', 'fallen']

const baseCues: Record<string, CueFn> = { ...ui, ...table, ...news, ...bn, ...jld, ...wol, ...count, ...score, ...variants }
const cues: Record<string, CueFn> = { ...baseCues, ...DC_THEME_CUES, ...DC_WOL_SAMPLED }
const villainIds = Object.keys(DC_THEME_CUES).filter(k => k.startsWith('villain:'))

const trim: Record<string, number> = {}
for (const k of Object.keys(cues)) {
  const base = k.split('@')[0]
  if (TICKS.includes(base)) trim[k] = 2.5
  else if (WORDS.includes(base)) trim[k] = 1.4
}
for (const k of [...DC_SCORE_CUES, ...villainIds]) trim[k] = 0.5
trim.drumroll = 0.7
for (const f of ['base', 'bn', 'jld', 'wol']) trim['gameStart:' + f] = 0.6

const categories: Record<string, SoundCategory> = {}
for (const k of Object.keys(cues)) categories[k] = 'play'
for (const k of Object.keys(cues)) if ((DC_UI_CUES as readonly string[]).includes(k.split('@')[0])) categories[k] = 'ui'
for (const k of [...DC_SCORE_CUES, ...villainIds]) categories[k] = 'score'

const SCENES: string[] = [...DC_SCORE_CUES, ...villainIds]

/** Which set a hero's or villain's theme belongs to, from its id (wlh…/wlSv… War of Light, bn… Blackest Night, the base
 *  set's own names, and the rest Justice League Dark): the sound lab sorts them by set. */
const BASE_THEMES = ['superman', 'batman', 'wonderWoman', 'flash', 'greenLantern', 'aquaman', 'cyborg', 'rasAlGhul', 'antiMonitor', 'atrocitus', 'blackManta', 'brainiac', 'captainCold', 'darkseid', 'deathstroke', 'joker', 'lexLuthor', 'parallax', 'sinestro']
const themeSet = (id: string) => (/^wl(h|Sv)[A-Z]/.test(id) ? 'wol' : /^bn[A-Z]/.test(id) ? 'bn' : BASE_THEMES.includes(id) ? 'base' : 'jld')
const themesOf = (table: Record<string, unknown>, set: string) => Object.keys(table).filter(id => themeSet(id) === set)

export const dcPack: SoundPack = {
  id: 'dc',
  space: 0.22,
  cues,
  banks: [WOL],
  haptic: {
    tap: 'tap', press: 'tap', tab: 'tap', read: 'tap', back: 'tap', seatTap: 'tap', select: 'tap', unselect: 'tap', undo: 'tap',
    cardOpen: 'select', playAll: 'select', countGroup: 'select',
    confirm: 'confirm', endTurn: 'confirm', ok: 'confirm',
    error: 'fail', theyWin: 'fail', lose: 'fail', toggle: 'select',
    startGame: 'success', notAScratch: 'success', youWin: 'success', win: 'success',
    yourTurn: 'turn', incoming: 'alert', hitYou: 'impact', drumroll: 'heartbeat',
  },
  // War of Light's bed first: it is the set being worked on, so the sound lab leads with it
  ambience: { lantern, gotham, crypt, mystery },
  trim,
  scenes: SCENES,
  categories,
  name: 'DC Deck-Building Game',
  // The sound lab's order: War of Light first (the set being worked on), then what every set shares, then the other sets.
  groups: [
    { label: 'War of Light: opening and set tune', cues: ['gameStart:wol', 'set:wol'] },
    { label: 'War of Light: its moves', cues: [...DC_WOL_CUES, ...DC_VARIANTS.wol.map(k => k + '@wol')] },
    { label: 'War of Light: Lantern rings', cues: DC_CORPS.map(ringCue) },
    { label: 'War of Light: heroes', cues: themesOf(DC_HERO_MOTIFS, 'wol').map(heroCue) },
    { label: 'War of Light: Super-Villains', cues: themesOf(DC_VILLAIN_THEMES, 'wol').map(villainCue) },
    { label: 'Every set: interface, buttons, sheets, menus', cues: DC_UI_CUES },
    { label: 'Every set: the table, cards, attacks, turns', cues: DC_TABLE_CUES },
    { label: 'Every set: news and recap', cues: DC_NEWS_CUES },
    { label: 'Every set: the final count', cues: DC_COUNT_CUES },
    { label: 'Every set: scores, openings, draft, endings', cues: DC_SCORE_CUES },
    { label: 'Base set: heroes', cues: themesOf(DC_HERO_MOTIFS, 'base').map(heroCue) },
    { label: 'Base set: Super-Villains', cues: themesOf(DC_VILLAIN_THEMES, 'base').map(villainCue) },
    { label: 'Blackest Night', cues: [...DC_BN_CUES, ...DC_VARIANTS.bn.map(k => k + '@bn')] },
    { label: 'Blackest Night: heroes', cues: themesOf(DC_HERO_MOTIFS, 'bn').map(heroCue) },
    { label: 'Blackest Night: Super-Villains', cues: themesOf(DC_VILLAIN_THEMES, 'bn').map(villainCue) },
    { label: 'Justice League Dark', cues: [...DC_JLD_CUES, ...DC_VARIANTS.jld.map(k => k + '@jld')] },
    { label: 'Justice League Dark: heroes', cues: themesOf(DC_HERO_MOTIFS, 'jld').map(heroCue) },
    { label: 'Justice League Dark: Super-Villains', cues: themesOf(DC_VILLAIN_THEMES, 'jld').map(villainCue) },
  ],
}

export default dcPack
