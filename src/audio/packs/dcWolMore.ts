// War of Light's version of every other in-game sound the set still borrowed from the base pack (the user's ruling,
// 2026-11-22: "all in-game ones"): the rest of the interface, the effects, the Blackest Night mechanics the set shares,
// the final count and the endings, all in the comic kit (dcWolKit.ts) in G minor at 100 BPM. The app-wide sounds (join,
// lobby, chat, emotes, starting and playing again) stay as they are. Small sounds keep to eight sources at once and
// G minor pentatonic; the endings are short scores in the set's frame (drums, 808, brass, the trumpet hook).

import type { CueFn } from '../types'
import { Synth } from '../synth'
import {
  B, GM9, HOOK, N, S, T, bell, brass, clap, coin, crash, crunch, glitch, hat, hiss, impact, kick, orch, osc, pent, pluck,
  rhodes, rim, riser, scratch, snare, spinUp, stab, sub808, tapeStop, thud, thwip, trumpet, vox, whoosh,
} from './dcWolKit'

const p = (s: Synth, m: number, at = 0, g = 0.035, dur = 0.12) => pluck(s, m, at, { gain: g, dur })
const tri = (s: Synth, m: number, at = 0, g = 0.03, dur = 0.12) => pluck(s, m, at, { gain: g, dur, wave: 'triangle' })
const blip = (s: Synth, from: number, to: number, at = 0, g = 0.03) => osc(s, { hz: from, toHz: to, dur: 0.06, gain: g, at })
const E8 = 0.3
/** The count's steps: G minor pentatonic up from G4, one step per beat of the count. */
const COUNT = pent(N.G4, 12)
/** A small groove of n bars under a score: kick, snare on 3, eighth hats. */
function beat(s: Synth, at: number, bars = 1, g = 1) {
  for (let b = 0; b < bars; b++) {
    const t = at + b * 4 * B
    ;[0, 5].forEach(k => kick(s, t + k * E8, 0.32 * g))
    snare(s, t + 4 * E8, 0.16 * g)
    for (let k = 0; k < 8; k++) hat(s, t + k * E8, false, k % 2 ? 0.014 * g : 0.022 * g)
  }
}

const CUES: Record<string, CueFn> = {
  // ── the rest of the interface ──
  /** A tab: a rim and a G. */
  'tab@wol': s => { rim(s, 0, 0.025); tri(s, N.G5, 0, 0.03, 0.1) },
  /** A page turned: two plucks, C up to F. */
  'page@wol': s => { p(s, N.C5, 0, 0.03, 0.08); p(s, N.F5, 0.06, 0.03, 0.1) },
  /** A menu opens: THWIP, a rhodes B flat and a D. */
  'menuOpen@wol': s => { thwip(s, 0, { gain: 0.03 }); rhodes(s, [N.Bb4], 0.03, { dur: 0.3, gain: 0.06 }); tri(s, N.D5, 0.05, 0.025, 0.15) },
  /** And closes: the flick down and a low G. */
  'menuClose@wol': s => { thwip(s, 0, { from: 3000, to: 900, gain: 0.025 }); p(s, N.G4, 0.03, 0.03, 0.12) },
  /** A toggle: a bloop up, G to D. */
  'toggle@wol': s => { blip(s, 500, 900); tri(s, N.G5, 0, 0.03, 0.08); tri(s, N.D6, 0.06, 0.03, 0.1) },
  /** Not allowed: a crunched low buzz, twice, a semitone apart. */
  'error@wol': s => { const c = crunch(s, 4, 2); stab(c, [N.G2], 0, { wave: 'square', dur: 0.1, gain: 0.05 }); stab(c, [N.Gb2], 0.13, { wave: 'square', dur: 0.18, gain: 0.05 }) },
  /** Done: a rim and a bell D. */
  'ok@wol': s => { rim(s, 0, 0.02); bell(s, N.D6, 0.02, { dur: 0.3, gain: 0.045 }) },
  /** Undo: the record rewound (a back-spin), then a G. */
  'undo@wol': s => { scratch(s, 0, { dur: 0.22, shape: [1.8, 0.3], gain: 0.03 }); p(s, N.G5, 0.25, 0.03, 0.12) },
  /** A look at a card: D down to G. */
  'look@wol': s => { tri(s, N.D5, 0, 0.03, 0.1); tri(s, N.G4, 0.07, 0.03, 0.12) },
  /** Looking away: G up to D. */
  'callBack@wol': s => { tri(s, N.G4, 0, 0.03, 0.1); tri(s, N.D5, 0.07, 0.03, 0.12) },
  /** The emote picker: three bubbles up. */
  'pickerOpen@wol': s => [N.D6, N.F6, N.G6].forEach((m, i) => { blip(s, 400, 1100, i * 0.05, 0.02); tri(s, m, i * 0.05 + 0.02, 0.025, 0.08) }),
  /** Skipped: a quick scratch-flick and F D falling. */
  'skip@wol': s => { scratch(s, 0, { dur: 0.1, shape: [1.4, 0.6], gain: 0.02 }); p(s, N.F5, 0.05, 0.028, 0.08); p(s, N.D5, 0.1, 0.028, 0.1) },
  /** Someone calls for attention: two bell Gs and a hat. */
  'call@wol': s => { bell(s, N.G5, 0, { dur: 0.3, gain: 0.05 }); bell(s, N.D6, 0.12, { dur: 0.4, gain: 0.05 }); hat(s, 0.12, true, 0.02) },
  /** A panel slides in: a breath of air and Bb C D. */
  'sheetIn@wol': s => { hiss(s, { dur: 0.18, freq: 1200, to: 3200, q: 1.2, attack: 0.08, gain: 0.013 }); [N.Bb4, N.C5, N.D5].forEach((m, i) => p(s, m, i * 0.035, 0.028, 0.1)) },
  /** And out. */
  'sheetOut@wol': s => { hiss(s, { dur: 0.18, freq: 3200, to: 1200, q: 1.2, attack: 0.04, gain: 0.012 }); [N.D5, N.C5, N.Bb4].forEach((m, i) => p(s, m, i * 0.035, 0.026, 0.1)) },
  /** A toast pops up: a bubble and a rhodes D. */
  'toast@wol': s => { blip(s, 400, 1200, 0, 0.025); rhodes(s, [N.D5], 0.02, { dur: 0.35, gain: 0.05 }) },
  /** A countdown beat: a rim and a low D. */
  'countdown@wol': s => { rim(s, 0, 0.04); kick(s, 0, 0.12); p(s, N.D5, 0, 0.03, 0.1) },
  /** A clock tick: a closed hat. */
  'tick@wol': s => { hat(s, 0, false, 0.03, 0); tri(s, N.G6, 0, 0.012, 0.03) },

  // ── effects on the table ──
  /** A punch: kick and a crunched snare. */
  'punch@wol': s => { kick(s, 0, 0.35); snare(crunch(s, 5, 2), 0, 0.14) },
  /** A card put on top of a deck: a THWIP and a D. */
  'topdeck@wol': s => { thwip(s, 0, { from: 900, to: 2600, gain: 0.025 }); p(s, N.D5, 0.04, 0.03, 0.1) },
  /** A stamp: kick, clap and a brass G D. */
  'stamp@wol': s => { kick(s, 0, 0.35); clap(s, 0, 0.1); brass(s, [N.G3, N.D4], 0.01, { dur: 0.2, gain: 0.07 }) },
  /** A heavy WHOOM: an 808 dropping and a low whoosh. */
  'whoom@wol': s => { sub808(s, N.G1, 0, 0.9, 0.3, N.G2); whoosh(s, 0, { dur: 0.6, from: 1200, to: 200, gain: 0.03 }) },
  /** UGH: a sad trombone in the comic voice, three falling squelches. */
  'ugh@wol': s => {
    const c = crunch(s, 6, 1.5)
    ;[[N.D4, N.Db4], [N.Db4, N.C4], [N.C4, N.G3]].forEach(([a, b], i) => osc(c, { type: 'sawtooth', m: a, to: b, glide: i === 2 ? 0.5 : 0.18, dur: i === 2 ? 0.6 : 0.22, lp: 1400, gain: 0.05, at: i * 0.25 }))
    kick(s, 0.5, 0.1, 40)
  },
  /** RRRIP: a scratch torn hard and a snare. */
  'rrrip@wol': s => { scratch(s, 0, { dur: 0.25, shape: [1.9, 0.3], base: 300, gain: 0.05 }); snare(s, 0.1, 0.12) },
  /** POW: the full impact, kick, 808, clap and brass. */
  'pow@wol': s => impact(s, N.G1, [N.G3, N.Bb3, N.D4, N.F4], 0, { gain: 0.9 }),
  /** OOF: a punch landing on a falling 808. */
  'oof@wol': s => { kick(s, 0, 0.35); sub808(s, N.D2, 0, 0.35, 0.22, N.G2); thud(s, 0, 0.06) },
  /** KA-BOOM (a villain beaten without a score of its own): a snare roll up into the big hit and a crash. */
  'kaBoom@wol': s => {
    for (let k = 0; k < 8; k++) snare(s, k * T, 0.05 + k * 0.012)
    riser(s, N.G3, 0, 0.6, { gain: 0.03 })
    impact(s, N.G1, [N.G3, N.D4, N.G4, N.Bb4], 0.6, { big: true, crash: 1.6 })
  },
  /** BOOM: a low hit, 808 and crash. */
  'boom@wol': s => { kick(s, 0, 0.45); sub808(s, N.G1, 0, 1, 0.32); crash(s, 0.02, 1.4, 0.04) },
  /** A disc flipped: a rim and a blip. */
  'discFlip@wol': s => { rim(s, 0, 0.03); blip(s, 700, 1400, 0, 0.02) },
  /** A card tucked away: the dyad wound down. */
  'tuck@wol': s => tapeStop(s, [N.G3, N.D4], 0, { dur: 0.35, gain: 0.05 }),
  /** A card shown to all: THWIP, then rhodes G minor 9 and a kick. */
  'cardShown@wol': s => { thwip(s, 0, { gain: 0.03 }); kick(s, 0.15, 0.2); rhodes(s, [N.Bb4, N.D5, N.A5], 0.15, { dur: 0.6, gain: 0.07 }) },
  /** A Location: an 808 and a rhodes chord with room around it. */
  'location@wol': s => { kick(s, 0, 0.25); sub808(s, N.G1, 0, 0.7, 0.18); rhodes(s, [N.G4, N.Bb4, N.D5], 0.02, { dur: 0.9, gain: 0.07, wet: 0.4 }) },
  /** Answered: a bubble D. */
  'answered@wol': s => { blip(s, 500, 1100, 0, 0.02); tri(s, N.D6, 0.02, 0.03, 0.1) },

  /** Someone else undid a move: the record rewound, quieter than your own undo, and a low G. */
  'undoSeen@wol': s => { scratch(s, 0, { dur: 0.18, shape: [1.6, 0.4], gain: 0.02 }); p(s, N.G4, 0.18, 0.025, 0.12) },
  /** One of your cards into your Crypt: a low 808 thump and D Bb falling. */
  'entomb@wol': s => { kick(s, 0, 0.2, 40); sub808(s, N.G1, 0, 0.4, 0.12); p(s, N.D4, 0.02, 0.035, 0.15); p(s, N.Bb3, 0.1, 0.035, 0.25) },

  // ── the news and the recap ──
  /** What happened to you, when you were hit: a crunched snare, a kick and two brass G minor stabs. */
  'newsHit@wol': s => { kick(s, 0, 0.3); snare(crunch(s, 5, 2), 0, 0.12); brass(s, [N.G3, N.Bb3, N.D4], 0, { dur: 0.12, gain: 0.06 }); brass(s, [N.G3, N.Bb3, N.D4], S, { dur: 0.35, gain: 0.07 }) },
  /** What happened to you, when nobody hit you: a rim, a soft brass G D and a bell. */
  'newsItem@wol': s => { rim(s, 0, 0.03); brass(s, [N.G3, N.D4], 0, { dur: 0.2, gain: 0.05 }); bell(s, N.D6, 0.1, { dur: 0.4, gain: 0.03 }) },
  /** "Not a scratch": four brass steps up and a bell. */
  'notAScratch@wol': s => { [N.G3, N.Bb3, N.D4, N.G4].forEach((m, i) => brass(s, [m], i * E8 / 2, { dur: i === 3 ? 0.5 : 0.12, gain: 0.07 })); kick(s, 0.45, 0.25); bell(s, N.D6, 0.45, { dur: 0.6, gain: 0.04 }) },
  /** The recap: a pickup on the snare and three brass steps. */
  'recap@wol': s => { snare(s, 0, 0.06); [N.G3, N.Bb3, N.D4].forEach((m, i) => brass(s, [m], T + i * S, { dur: 0.12, gain: 0.06 })); kick(s, T + 2 * S, 0.2); p(s, N.G5, T + 2 * S, 0.03, 0.2) },
  /** A recap tag: a pop. */
  'recapTag@wol': s => { blip(s, 400, 1100, 0, 0.02); tri(s, N.D6, 0.02, 0.03, 0.08) },
  /** Your own pill: G and D. */
  'ownPill@wol': s => { tri(s, N.G5, 0, 0.03, 0.1); tri(s, N.D6, 0.05, 0.03, 0.12) },
  /** The top of a deck shown: bells G D and a kick. */
  'shownTop@wol': s => { kick(s, 0, 0.2); bell(s, N.G5, 0, { dur: 0.5, gain: 0.05 }); bell(s, N.D6, 0.08, { dur: 0.6, gain: 0.045 }) },
  /** Hands shown: two brass chords, D then G, on the kick. */
  'shownHands@wol': s => { brass(s, [N.D4, N.F4, N.A4], 0, { dur: 0.2, gain: 0.06 }); kick(s, 2 * S, 0.3); brass(s, [N.G3, N.Bb3, N.D4], 2 * S, { dur: 0.4, gain: 0.07 }); hat(s, 2 * S, true, 0.02) },
  /** Your card played by someone else: a rhodes D, then F and A. */
  'yourCardPlayed@wol': s => { rhodes(s, [N.D5], 0, { dur: 0.6, gain: 0.07 }); tri(s, N.F5, 0.06, 0.025, 0.2); tri(s, N.A5, 0.12, 0.025, 0.3) },

  // ── the Blackest Night mechanics War of Light shares ──
  /** A card rises: an 808 gliding up under a riser and a ghostly "oo". */
  'rise@wol': s => { riser(s, N.G3, 0, 0.8, { gain: 0.03 }); sub808(s, N.G2, 0, 0.9, 0.2, N.G1); vox(s, [N.D5], 0.6, { dur: 0.7, vowel: 'o', gain: 0.07, wet: 0.4 }) },
  /** Paying for it: a coin and a low brass G. */
  'risePay@wol': s => { coin(s, 0, 0.035); brass(s, [N.G3, N.D4], 0.04, { dur: 0.25, gain: 0.06 }) },
  /** Madness: the beat glitching on a tritone. */
  'madness@wol': s => { brass(s, [N.G3, N.Db4], 0, { dur: 0.3, gain: 0.07 }); glitch(s, [N.G4, N.Db5, N.G5], 0.05, { dur: 0.4, gain: 0.04 }) },
  /** A haunting: a tremolo "oo" bending from G to Ab. */
  'haunt@wol': s => { vox(s, [N.G4], 0, { dur: 1.1, vowel: 'u', to: 'o', gain: 0.07, wet: 0.5 }); osc(s, { type: 'triangle', m: N.G5, to: N.Ab5, glide: 0.8, dur: 1, gain: 0.02, at: 0.15, wet: 0.5 }) },
  /** A hero falls: the record stops on a falling G minor, and a low thud. */
  'fallen@wol': s => { tapeStop(s, [N.G4, N.Bb4, N.D5], 0, { dur: 0.8, gain: 0.06 }); kick(s, 0.7, 0.3, 40); sub808(s, N.G1, 0.7, 0.7, 0.18) },
  /** Reborn: the record spun back up into a bright brass G major and a crash. */
  'reborn@wol': s => { spinUp(s, [N.G3, N.D4], 0, { dur: 0.4, gain: 0.06 }); kick(s, 0.4, 0.35); brass(s, [N.G3, N.B3, N.D4], 0.4, { dur: 0.6, gain: 0.08 }); crash(s, 0.4, 1, 0.03) },
  /** Restored: a riser into rhodes G minor 9 and a bell. */
  'restored@wol': s => { riser(s, N.G3, 0, 0.6, { gain: 0.025 }); rhodes(s, [N.Bb4, N.D5, N.A5], 0.6, { dur: 0.8, gain: 0.07 }); bell(s, N.G6, 0.65, { dur: 0.6, gain: 0.03 }) },
  /** Looking through a deck: three bells. */
  'surveil@wol': s => [N.D5, N.Ab5, N.G5].forEach((m, i) => bell(s, m, i * 0.1, { dur: 0.45, gain: 0.04 })),
  /** To the pile: F D C falling. */
  'toPile@wol': s => [N.F5, N.D5, N.C5].forEach((m, i) => p(s, m, i * 0.05, 0.03 - i * 0.004, 0.1)),
  /** The crypt opens: a slow tape-stop on a low G and a bell Db. */
  'cryptOpen@wol': s => { kick(s, 0, 0.3, 38); tapeStop(s, [N.G2, N.D3], 0, { dur: 1, gain: 0.06 }); bell(s, N.Db5, 0.3, { dur: 1.2, gain: 0.04, wet: 0.5 }) },
  /** A Black Lantern rises: a low 808 heartbeat and a dark "oo" over a crunched G minor. */
  'blackLantern@wol': s => {
    vox(s, [N.G3, N.Bb3, N.D4], 0, { dur: 2.6, vowel: 'u', attack: 0.6, gain: 0.06, wet: 0.5 })
    ;[0.6, 1.3, 1.9, 2.5].forEach((t, i) => { kick(s, t, 0.3 - i * 0.04, 40); kick(s, t + 0.18, 0.2 - i * 0.03, 40) })
    stab(crunch(s, 4, 2), [N.G2, N.Db3], 0.6, { wave: 'sawtooth', dur: 2, attack: 0.4, gain: 0.03 })
  },

  // ── the final count ──
  /** One kind counted: a step up the count's run (its pitch is the beat number), a rim and a soft kick. */
  'countGroup@wol': s => {
    const k = Math.max(0, Math.min(COUNT.length - 1, Math.round(s.pitch))), m = COUNT[k] - s.pitch
    p(s, m, 0, 0.045, 0.2); tri(s, m + 12, 0, 0.015, 0.1)
    rim(s, 0, 0.03); kick(s, 0, 0.12)
  },
  /** A gold chip's points paid: KA-CHING and a bell. */
  'countPaid@wol': s => { coin(s, 0, 0.04); bell(s, N.D6, 0.05, { dur: 0.5, gain: 0.04 }) },
  /** The lead changes hands: a scratch and G Bb C D up. */
  'leadChange@wol': s => { scratch(s, 0, { dur: 0.12, shape: [0.5, 1.6], gain: 0.025 }); [N.G4, N.Bb4, N.C5, N.D5].forEach((m, i) => p(s, m, 0.08 + i * 0.04, 0.032, 0.1)) },
  /** The Super-Villains counted last: kick, 808, clap and a brass G minor. */
  'countVillains@wol': s => { kick(s, 0, 0.4); sub808(s, N.G1, 0, 0.6, 0.22); clap(s, 0, 0.12); brass(s, [N.G3, N.Bb3, N.D4], 0, { dur: 0.35, gain: 0.08 }) },
  /** The drumroll before the winner: a snare roll swelling into a riser (about two seconds). */
  'drumroll@wol': s => {
    let t = 0
    for (let k = 0; k < 24; k++) { snare(s, t, 0.03 + k * 0.005, { pan: k % 2 ? 0.15 : -0.15 }); t += k < 16 ? S / 2 : T / 2 }
    riser(s, N.G3, 0.4, 1.6, { gain: 0.03, ticks: false })
  },
  /** You won: the trumpet hook over a bar of the beat, into the big hit, the orchestra and a crash. About three seconds. */
  'youWin@wol': s => {
    beat(s, 0, 1)
    sub808(s, N.G1, 0, 1, 0.2); sub808(s, N.C2, 2 * B, 1, 0.2)
    HOOK.forEach(([m, at, len]) => trumpet(s, m, at * S, { dur: len * S + 0.02, gain: 0.065 }))
    brass(s, GM9.slice(1), 0, { dur: 0.3, gain: 0.06 })
    impact(s, N.G1, [N.G3, N.B3, N.D4, N.G4], 4 * B, { big: true, crash: 2 })
    trumpet(s, N.D5, 4 * B, { dur: 0.6, gain: 0.07 })
  },
  /** Someone else won: the hook's first notes slowing on a tape stop, a low brass and a soft hit. */
  'theyWin@wol': s => {
    kick(s, 0, 0.3); sub808(s, N.G1, 0, 0.8, 0.2)
    HOOK.slice(0, 4).forEach(([m], i) => trumpet(s, m, i * E8, { dur: E8, gain: 0.055 }))
    tapeStop(s, [N.D4, N.F4, N.A4], 4 * E8, { dur: 0.9, gain: 0.06 })
    kick(s, 2.2, 0.3); brass(s, [N.Eb3, N.G3, N.Bb3], 2.2, { dur: 0.8, gain: 0.07 }); crash(s, 2.2, 1.2, 0.025)
  },
  /** A short win sting: POW and the brass G major. */
  'win@wol': s => { impact(s, N.G1, [N.G3, N.B3, N.D4], 0); trumpet(s, N.G4, 0.15, { dur: 0.15, gain: 0.06 }); trumpet(s, N.D5, 0.3, { dur: 0.4, gain: 0.065 }) },
  /** A short loss: the record winding down. */
  'lose@wol': s => { tapeStop(s, [N.G4, N.Bb4, N.D5], 0, { dur: 0.8, gain: 0.06 }); kick(s, 0.7, 0.25, 40) },
  /** A tie: two even stabs on a fifth. */
  'draw@wol': s => { kick(s, 0, 0.25); brass(s, [N.G3, N.D4], 0, { dur: 0.2, gain: 0.06 }); kick(s, 2 * S, 0.25); brass(s, [N.G3, N.D4], 2 * S, { dur: 0.35, gain: 0.06 }) },
  /** The end screen: two bars of the lo-fi beat with the hook on the keys, signing off. About five seconds. */
  'endTheme@wol': s => {
    beat(s, 0, 2, 0.6)
    ;[[N.G1, 0], [N.Eb2, 2 * B], [N.C2, 4 * B], [N.D2, 6 * B]].forEach(([m, t]) => sub808(s, m, t, 1, 0.15))
    ;[[N.G4, N.Bb4, N.D5], [N.Eb4, N.G4, N.Bb4], [N.C4, N.Eb4, N.G4], [N.D4, N.F4, N.A4]].forEach((c, i) => rhodes(s, c, i * 2 * B, { dur: 1.1, gain: 0.06 }))
    HOOK.forEach(([m, at, len]) => tri(s, m + 12, 4 * B + at * S, 0.03, len * S))
    brass(s, [N.G3, N.Bb3, N.D4], 8 * B, { dur: 0.6, gain: 0.06 }); crash(s, 8 * B, 1.4, 0.025)
  },

  // ── the draft ──
  /** The draft opens: four bars' pickup on the kick and hats, brass G and D, then the G minor stab. */
  'draftOpen@wol': s => {
    for (let i = 0; i < 4; i++) { kick(s, i * E8, 0.25); brass(s, [i % 2 ? N.D3 : N.G3], i * E8, { dur: 0.12, gain: 0.05 }); hat(s, i * E8 + S, false, 0.02) }
    impact(s, N.G1, [N.G3, N.Bb3, N.D4], 4 * E8, { gain: 0.8 })
  },
  /** The heroes dealt (in place of the opening, after a draft): a riser, the hook's first bar and the big hit. */
  'heroesDealt@wol': s => {
    riser(s, N.G3, 0, 0.9, { gain: 0.035 })
    for (let k = 0; k < 6; k++) snare(s, 0.45 + k * T, 0.04 + k * 0.015)
    impact(s, N.G1, GM9.slice(1), 0.9, { crash: 1.2 })
    HOOK.slice(0, 6).forEach(([m], i) => trumpet(s, m, 0.9 + i * S, { dur: S + 0.02, gain: 0.06 }))
    for (let k = 1; k < 8; k++) hat(s, 0.9 + k * S, false, 0.02)
    brass(s, [N.G3, N.Bb3, N.D4], 0.9 + 8 * S, { dur: 0.4, gain: 0.07 }); orch(s, N.G4, 0.9 + 8 * S, { gain: 0.08 })
  },
}
/** The same Synth, k times as loud (a whole cue's level in one place). */
function vol(s: Synth, k: number): Synth {
  const v = new Synth(s.ctx, s.out, s.gain * k, s.pitch, s.send, s.space)
  v.tag = s.tag
  return v
}
/** Levels, matched (by the ear tool) to the sounds they replace and to the set's other taps. */
const LEVEL: Record<string, number> = {
  menuClose: 1.4, pickerOpen: 1.4, ownPill: 1.4, sheetIn: 1.3, sheetOut: 1.3, risePay: 1.8, madness: 1.8, restored: 1.6,
  countPaid: 1.5, surveil: 1.5, draftOpen: 0.5, endTheme: 0.55, blackLantern: 0.55, haunt: 0.55, youWin: 0.75, win: 0.65,
  heroesDealt: 0.7, newsItem: 2.2,
}
export const DC_WOL_MORE: Record<string, CueFn> = Object.fromEntries(Object.entries(CUES).map(([k, fn]) => {
  const g = LEVEL[k.replace('@wol', '')]
  return [k, g ? ((s, o) => fn(vol(s, g), o)) as CueFn : fn]
}))
/** The cues above that are moments, not taps (a hit, a card shown, a hero rising): up to the general budget. */
export const DC_WOL_MORE_MOMENTS = ['pow', 'cardShown', 'location', 'notAScratch', 'shownHands', 'rise', 'reborn', 'restored', 'countVillains', 'win']
/** The cues above that are scores (budgets of a big moment, not a tap). */
export const DC_WOL_MORE_SCORES = ['kaBoom', 'blackLantern', 'drumroll', 'youWin', 'theyWin', 'endTheme', 'draftOpen', 'heroesDealt']
