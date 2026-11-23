// War of Light's graveyard colour, laid over the rest of the set so it meshes with the keywords (dcWolKeywords.ts): the
// comic cues keep their drums, brass and timing, and the crypt bank (church organ, a tubular bell, a choir, a music box,
// xylophone bones, an orchestral bass drum) joins them where a card goes to the grave, comes back, or a game turns.
// Each layer is booked at the moment its cue already lands, so nothing moves; small table sounds get one soft note at
// most (taps must not be ticky).

import type { CueFn } from '../types'
import type { Synth } from '../synth'
import { B, HOOK, N, S } from './dcWolKit'
import { c, chord, lid } from './dcWolKeywords'

const E8 = 0.3
const toll = (s: Synth, m: number, at: number, g: number) => c(s, 'tubBell', m, at, g, { wet: 0.55 })

const LAYERS: Record<string, (s: Synth) => void> = {
  // ── the set and the game ──
  'set:wol': s => { lid(s, 0.3, 0.3); chord(s, 'organ', [N.G2, N.D3, N.Bb3], 0.3, 0.2, { dur: 0.9, release: 0.6, wet: 0.4 }); toll(s, N.D5, 1.5, 0.1) },
  'gameStart:wol': s => {
    toll(s, N.G3, 0, 0.12)
    chord(s, 'choirOo', [N.G4, N.D5], 0.4, 0.14, { dur: 1.1, attack: 0.5, release: 0.3, wet: 0.5 })
    lid(s, 1.5, 0.3)
    chord(s, 'organ', [N.G2, N.D3, N.G3, N.Bb3], 1.5 + 16 * S, 0.24, { dur: 1.2, release: 0.9, wet: 0.45 })
    toll(s, N.G4, 1.5 + 16 * S, 0.12)
  },
  'heroesDealt@wol': s => { lid(s, 0.9, 0.28); chord(s, 'organ', [N.G2, N.D3, N.Bb3], 0.9, 0.2, { dur: 1, release: 0.6, wet: 0.4 }); toll(s, N.D5, 0.9 + 8 * S, 0.1) },
  'draftOpen@wol': s => { for (let i = 0; i < 4; i++) c(s, 'bassDrum', 36, i * E8, 0.09); chord(s, 'organ', [N.G2, N.D3, N.Bb3], 4 * E8, 0.2, { dur: 0.8, release: 0.6, wet: 0.4 }) },

  // ── the turn ──
  'yourTurn@wol': s => toll(s, N.D5, S, 0.07),
  'turnPass@wol': s => c(s, 'musicBox', N.D6, 0.2, 0.045, { wet: 0.5 }),

  // ── the graveyard moves ──
  'entomb@wol': s => { c(s, 'bassDrum', 36, 0, 0.18); chord(s, 'organ', [N.G2, N.D3], 0, 0.14, { dur: 0.35, release: 0.3, wet: 0.35 }) },
  'toPile@wol': s => [N.F4, N.D4, N.C4].forEach((m, i) => c(s, 'xylo', m, i * 0.05, 0.04 - i * 0.006)),
  'cryptOpen@wol': s => { chord(s, 'organ', [N.G2, N.Db3], 0, 0.2, { dur: 1, attack: 0.15, release: 0.7, wet: 0.45 }); toll(s, N.G4, 0.3, 0.1) },
  'rise@wol': s => { chord(s, 'choirOo', [N.G4, N.D5], 0.5, 0.15, { dur: 0.6, attack: 0.15, release: 0.5, wet: 0.5 }); toll(s, N.D5, 0.85, 0.08) },
  'risePay@wol': s => chord(s, 'harpsi', [N.G3, N.D4], 0.04, 0.08),
  'restored@wol': s => { chord(s, 'choirAh', [N.Bb4, N.D5], 0.6, 0.14, { dur: 0.7, attack: 0.05, release: 0.5, wet: 0.5 }); c(s, 'musicBox', N.G6, 0.65, 0.06, { wet: 0.5 }) },
  'blackLantern@wol': s => {
    chord(s, 'organ', [N.G2, N.Db3, N.G3], 0.6, 0.12, { dur: 2, attack: 0.4, release: 0.8, wet: 0.5 })
    ;[0.6, 1.9].forEach((t, i) => toll(s, N.G3, t, 0.12 - i * 0.03))
    c(s, 'bassDrum', 36, 0.6, 0.2)
  },
  knockedOut: s => { lid(s, 0.9, 0.25); chord(s, 'organ', [N.G2, N.Db3], 0.9, 0.16, { dur: 0.7, release: 0.6, wet: 0.45 }); toll(s, N.G3, 0.9, 0.08) },

  // ── cards to the grave: discards, the Line-Up swept ──
  'discard@wol': s => c(s, 'xylo', N.G3, 0.1, 0.035),
  'sweep@wol': s => { c(s, 'bassDrum', 36, 0, 0.035); c(s, 'xylo', N.D4, 0.12, 0.02, { pan: -0.3 }) },
  lineupSweep: s => { c(s, 'bassDrum', 36, 0.05, 0.045); chord(s, 'organ', [N.G2, N.D3], 0.05, 0.045, { dur: 0.4, release: 0.3, wet: 0.4 }) },
  'shuffle@wol': s => chord(s, 'organ', [N.G2, N.D3, N.Bb3], 0.15, 0.03, { dur: 0.45, attack: 0.1, release: 0.3, wet: 0.45 }),

  // ── hit: attacks make you discard and destroy ──
  'incoming@wol': s => { toll(s, N.G3, 0.04, 0.1); c(s, 'bassDrum', 36, 0.04, 0.2) },
  'hitYou@wol': s => { lid(s, 0, 0.22); toll(s, N.Ab3, 0.05, 0.08) },
  'newsHit@wol': s => toll(s, N.G3, 0.6, 0.07),

  // ── the reckoning: the final count ──
  'countPaid@wol': s => toll(s, N.G5, 0.05, 0.06),
  'leadChange@wol': s => chord(s, 'organ', [N.G3, N.D4], 0.2, 0.08, { dur: 0.35, release: 0.3, wet: 0.4 }),
  'countVillains@wol': s => { lid(s, 0, 0.25); chord(s, 'organ', [N.G2, N.D3, N.Bb3], 0, 0.16, { dur: 0.7, release: 0.6, wet: 0.45 }) },
  'drumroll@wol': s => { for (let k = 0; k < 12; k++) c(s, 'bassDrum', 36, k * 0.15, 0.02 + k * 0.005); toll(s, N.D4, 1.9, 0.08) },

  // ── Black Hand, the Black Lantern: his call is the one commander that belongs to the grave ──
  'commander:wlcBlackHand': s => { toll(s, N.G3, 0.3, 0.1); c(s, 'choirOo', N.G4, 0.5, 0.1, { dur: 0.8, attack: 0.25, release: 0.5, wet: 0.55 }); lid(s, 1.56, 0.22) },

  // ── the ending ──
  'youWin@wol': s => { chord(s, 'organ', [N.G2, N.D3, N.G3, N.B3], 4 * B, 0.22, { dur: 1.4, release: 1, wet: 0.45 }); chord(s, 'choirAh', [N.G4, N.B4, N.D5], 4 * B, 0.18, { dur: 1.2, attack: 0.03, release: 0.8, wet: 0.5 }); toll(s, N.G5, 4 * B, 0.1) },
  'theyWin@wol': s => { chord(s, 'organ', [N.Eb2, N.Bb2, N.G3], 2.2, 0.2, { dur: 1.2, release: 1, wet: 0.5 }); toll(s, N.G3, 2.2, 0.12); c(s, 'choirOo', N.G4, 2.3, 0.1, { dur: 0.9, attack: 0.3, release: 0.6, wet: 0.55 }) },
  'win@wol': s => toll(s, N.D5, 0.3, 0.08),
  'lose@wol': s => { toll(s, N.G3, 0.7, 0.1); chord(s, 'organ', [N.G2, N.Bb2], 0.7, 0.12, { dur: 0.6, release: 0.5, wet: 0.45 }) },
  'endTheme@wol': s => {
    ;[[N.G2, N.D3], [N.Eb2, N.Bb2], [N.C3, N.G3], [N.D3, N.A3]].forEach((ch, i) => chord(s, 'organ', ch, i * 2 * B, 0.06, { dur: 1.1, attack: 0.1, release: 0.4, wet: 0.4 }))
    HOOK.forEach(([m, at, len]) => c(s, 'musicBox', m + 12, 4 * B + at * S, 0.035, { dur: len * S, wet: 0.45 }))
    toll(s, N.G4, 8 * B, 0.1)
  },
}

/** Lays the graveyard over the given cues, each after its own sound. */
export function withGrave(cues: Record<string, CueFn>): Record<string, CueFn> {
  const out = { ...cues }
  for (const [k, layer] of Object.entries(LAYERS)) {
    const base = cues[k]
    if (base) out[k] = (s, o) => { base(s, o); layer(s) }
  }
  return out
}
export const DC_WOL_GRAVE_CUES = Object.keys(LAYERS)
