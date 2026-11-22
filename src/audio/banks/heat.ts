// Heat's bank: race day's guitar, brass, bell, kit, whistle, crowd and whoosh. Written by tools/audio/prep-heat.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const HEAT_BANK: BankManifest = {
  id: 'heat',
  base: '/audio/heat/',
  instruments: {
    kick: {
      kind: 'oneshot',
      zones: [
        {
          file: 'kick-1-4db97c75.m4a',
          root: 36,
          lo: 29,
          hi: 43,
          rr: 1,
          seconds: 0.5
        },
        {
          file: 'kick-2-fc0756a4.m4a',
          root: 36,
          lo: 29,
          hi: 43,
          rr: 2,
          seconds: 0.5
        }
      ],
      fallback: 'kick',
      core: true,
      gain: 1
    },
    snare: {
      kind: 'oneshot',
      zones: [
        {
          file: 'snare-1-11b9566f.m4a',
          root: 38,
          lo: 31,
          hi: 45,
          rr: 1,
          seconds: 0.5
        },
        {
          file: 'snare-2-1ef3ec73.m4a',
          root: 38,
          lo: 31,
          hi: 45,
          rr: 2,
          seconds: 0.5
        }
      ],
      fallback: 'snare',
      core: true,
      gain: 1
    },
    clap: {
      kind: 'oneshot',
      zones: [
        {
          file: 'clap-1-ae577f46.m4a',
          root: 39,
          lo: 32,
          hi: 46,
          rr: 1,
          seconds: 0.4
        }
      ],
      fallback: 'snare',
      core: false,
      gain: 1
    },
    crash: {
      kind: 'oneshot',
      zones: [
        {
          file: 'crash-1-fa097795.m4a',
          root: 49,
          lo: 42,
          hi: 56,
          rr: 1,
          seconds: 2
        }
      ],
      fallback: 'cymbal',
      core: true,
      gain: 1
    },
    whistle: {
      kind: 'oneshot',
      zones: [
        {
          file: 'whistle-1-805afdf6.m4a',
          root: 72,
          lo: 65,
          hi: 79,
          rr: 1,
          seconds: 0.8
        }
      ],
      fallback: 'flute',
      core: false,
      gain: 1
    },
    guitar: {
      kind: 'oneshot',
      zones: [
        {
          file: 'guitar-E2-c6905f05.m4a',
          root: 40,
          lo: 35,
          hi: 41,
          seconds: 1.6
        },
        {
          file: 'guitar-G2-c2c2b5d7.m4a',
          root: 43,
          lo: 42,
          hi: 44,
          seconds: 1.6
        },
        {
          file: 'guitar-As2-d4c95666.m4a',
          root: 46,
          lo: 45,
          hi: 47,
          seconds: 1.6
        },
        {
          file: 'guitar-Cs3-4c6c1295.m4a',
          root: 49,
          lo: 48,
          hi: 50,
          seconds: 1.6
        },
        {
          file: 'guitar-E3-cae66a9c.m4a',
          root: 52,
          lo: 51,
          hi: 53,
          seconds: 1.6
        },
        {
          file: 'guitar-G3-dc49b2ec.m4a',
          root: 55,
          lo: 54,
          hi: 56,
          seconds: 1.6
        },
        {
          file: 'guitar-As3-102ed61d.m4a',
          root: 58,
          lo: 57,
          hi: 59,
          seconds: 1.6
        },
        {
          file: 'guitar-Cs4-77ff5184.m4a',
          root: 61,
          lo: 60,
          hi: 62,
          seconds: 1.6
        },
        {
          file: 'guitar-E4-be5aaa2b.m4a',
          root: 64,
          lo: 63,
          hi: 69,
          seconds: 1.6
        }
      ],
      fallback: 'string',
      core: true,
      gain: 1
    },
    brass: {
      kind: 'oneshot',
      zones: [
        {
          file: 'brass-A3-37679364.m4a',
          root: 57,
          lo: 52,
          hi: 58,
          seconds: 2
        },
        {
          file: 'brass-C4-99795afa.m4a',
          root: 60,
          lo: 59,
          hi: 61,
          seconds: 2
        },
        {
          file: 'brass-Ds4-45a0de0d.m4a',
          root: 63,
          lo: 62,
          hi: 64,
          seconds: 2
        },
        {
          file: 'brass-Fs4-71f4d691.m4a',
          root: 66,
          lo: 65,
          hi: 67,
          seconds: 2
        },
        {
          file: 'brass-A4-f6a933a4.m4a',
          root: 69,
          lo: 68,
          hi: 70,
          seconds: 2
        },
        {
          file: 'brass-C5-ed4cf7e0.m4a',
          root: 72,
          lo: 71,
          hi: 73,
          seconds: 2
        },
        {
          file: 'brass-Ds5-a60b0b11.m4a',
          root: 75,
          lo: 74,
          hi: 76,
          seconds: 2
        },
        {
          file: 'brass-Fs5-84ef32f2.m4a',
          root: 78,
          lo: 77,
          hi: 83,
          seconds: 2
        }
      ],
      fallback: 'horn',
      core: true,
      gain: 1
    },
    bell: {
      kind: 'oneshot',
      zones: [
        {
          file: 'bell-E4-a1cd22ef.m4a',
          root: 64,
          lo: 59,
          hi: 65,
          seconds: 3
        },
        {
          file: 'bell-Gs4-3af9d9a5.m4a',
          root: 68,
          lo: 66,
          hi: 69,
          seconds: 3
        },
        {
          file: 'bell-C5-fb61668a.m4a',
          root: 72,
          lo: 70,
          hi: 73,
          seconds: 3
        },
        {
          file: 'bell-E5-ea76e24d.m4a',
          root: 76,
          lo: 74,
          hi: 77,
          seconds: 3
        },
        {
          file: 'bell-Gs5-8a5774c2.m4a',
          root: 80,
          lo: 78,
          hi: 85,
          seconds: 3
        }
      ],
      fallback: 'bell',
      core: false,
      gain: 1
    },
    crowd: {
      kind: 'oneshot',
      zones: [
        {
          file: 'crowd-1-bfe4389f.m4a',
          root: 60,
          lo: 0,
          hi: 127,
          rr: 1,
          seconds: 6
        },
        {
          file: 'crowd-2-350c7272.m4a',
          root: 60,
          lo: 0,
          hi: 127,
          rr: 2,
          seconds: 6
        }
      ],
      fallback: 'noise',
      gain: 1
    },
    whoosh: {
      kind: 'oneshot',
      zones: [
        {
          file: 'whoosh-1-89097525.m4a',
          root: 60,
          lo: 0,
          hi: 127,
          rr: 1,
          seconds: 2.2
        }
      ],
      fallback: 'noise',
      gain: 1
    }
  },
  credits: [
    'Distortion guitar, brass section, tubular bells, Power-kit kick, snare, clap and crash, whistle, applause and reverse cymbal: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'
  ]
}
