// Home's bank: the lamplit games room's vibraphone, celesta, upright bass, wood and brush. Written by tools/audio/prep-home.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const HOME_BANK: BankManifest = {
  id: 'home',
  base: '/audio/home/',
  instruments: {
    blockHi: {
      kind: 'oneshot',
      zones: [
        {
          file: 'blockHi-1-b680ae62.m4a',
          root: 76,
          lo: 69,
          hi: 83,
          rr: 1,
          seconds: 0.25
        },
        {
          file: 'blockHi-2-6136759b.m4a',
          root: 76,
          lo: 69,
          hi: 83,
          rr: 2,
          seconds: 0.25
        },
        {
          file: 'blockHi-3-570b18b2.m4a',
          root: 76,
          lo: 69,
          hi: 83,
          rr: 3,
          seconds: 0.25
        }
      ],
      fallback: 'rim',
      core: true,
      gain: 1
    },
    blockLo: {
      kind: 'oneshot',
      zones: [
        {
          file: 'blockLo-1-84519368.m4a',
          root: 77,
          lo: 70,
          hi: 84,
          rr: 1,
          seconds: 0.3
        },
        {
          file: 'blockLo-2-6bb6dd1a.m4a',
          root: 77,
          lo: 70,
          hi: 84,
          rr: 2,
          seconds: 0.3
        }
      ],
      fallback: 'rim',
      core: true,
      gain: 1
    },
    claves: {
      kind: 'oneshot',
      zones: [
        {
          file: 'claves-1-62c53d7a.m4a',
          root: 75,
          lo: 68,
          hi: 82,
          rr: 1,
          seconds: 0.25
        },
        {
          file: 'claves-2-d1b13459.m4a',
          root: 75,
          lo: 68,
          hi: 82,
          rr: 2,
          seconds: 0.25
        }
      ],
      fallback: 'rim',
      core: true,
      gain: 1
    },
    brush: {
      kind: 'oneshot',
      zones: [
        {
          file: 'brush-1-24e9c95c.m4a',
          root: 38,
          lo: 31,
          hi: 45,
          rr: 1,
          seconds: 0.5
        },
        {
          file: 'brush-2-e41872f2.m4a',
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
    vibes: {
      kind: 'oneshot',
      zones: [
        {
          file: 'vibes-F3-84737a32.m4a',
          root: 53,
          lo: 48,
          hi: 54,
          seconds: 3.2
        },
        {
          file: 'vibes-Gs3-c89f2069.m4a',
          root: 56,
          lo: 55,
          hi: 57,
          seconds: 3.2
        },
        {
          file: 'vibes-B3-a68430aa.m4a',
          root: 59,
          lo: 58,
          hi: 60,
          seconds: 3.2
        },
        {
          file: 'vibes-D4-4bf721f1.m4a',
          root: 62,
          lo: 61,
          hi: 63,
          seconds: 3.2
        },
        {
          file: 'vibes-F4-b975ecc7.m4a',
          root: 65,
          lo: 64,
          hi: 66,
          seconds: 3.2
        },
        {
          file: 'vibes-Gs4-bed95402.m4a',
          root: 68,
          lo: 67,
          hi: 69,
          seconds: 3.2
        },
        {
          file: 'vibes-B4-12fedcca.m4a',
          root: 71,
          lo: 70,
          hi: 72,
          seconds: 3.2
        },
        {
          file: 'vibes-D5-ba06e1ba.m4a',
          root: 74,
          lo: 73,
          hi: 75,
          seconds: 3.2
        },
        {
          file: 'vibes-F5-436fdd6b.m4a',
          root: 77,
          lo: 76,
          hi: 78,
          seconds: 3.2
        },
        {
          file: 'vibes-Gs5-bd17a3a7.m4a',
          root: 80,
          lo: 79,
          hi: 81,
          seconds: 3.2
        },
        {
          file: 'vibes-B5-c1daa275.m4a',
          root: 83,
          lo: 82,
          hi: 84,
          seconds: 3.2
        },
        {
          file: 'vibes-D6-ee965891.m4a',
          root: 86,
          lo: 85,
          hi: 87,
          seconds: 3.2
        },
        {
          file: 'vibes-F6-f2b67c11.m4a',
          root: 89,
          lo: 88,
          hi: 94,
          seconds: 3.2
        }
      ],
      fallback: 'marimba',
      core: true,
      gain: 1
    },
    celesta: {
      kind: 'oneshot',
      zones: [
        {
          file: 'celesta-F4-ef58a95a.m4a',
          root: 65,
          lo: 60,
          hi: 66,
          seconds: 2
        },
        {
          file: 'celesta-A4-a434722d.m4a',
          root: 69,
          lo: 67,
          hi: 70,
          seconds: 2
        },
        {
          file: 'celesta-Cs5-830891df.m4a',
          root: 73,
          lo: 71,
          hi: 74,
          seconds: 2
        },
        {
          file: 'celesta-F5-5e8b7002.m4a',
          root: 77,
          lo: 75,
          hi: 78,
          seconds: 2
        },
        {
          file: 'celesta-A5-17b6a488.m4a',
          root: 81,
          lo: 79,
          hi: 82,
          seconds: 2
        },
        {
          file: 'celesta-Cs6-864033e9.m4a',
          root: 85,
          lo: 83,
          hi: 86,
          seconds: 2
        },
        {
          file: 'celesta-F6-6165fc91.m4a',
          root: 89,
          lo: 87,
          hi: 90,
          seconds: 2
        },
        {
          file: 'celesta-A6-1736dc26.m4a',
          root: 93,
          lo: 91,
          hi: 98,
          seconds: 2
        }
      ],
      fallback: 'bell',
      core: true,
      gain: 1
    },
    bass: {
      kind: 'oneshot',
      zones: [
        {
          file: 'bass-E1-4e47ac37.m4a',
          root: 28,
          lo: 23,
          hi: 29,
          seconds: 1.8
        },
        {
          file: 'bass-Gs1-aec3fde8.m4a',
          root: 32,
          lo: 30,
          hi: 33,
          seconds: 1.8
        },
        {
          file: 'bass-C2-ddac8ff4.m4a',
          root: 36,
          lo: 34,
          hi: 37,
          seconds: 1.8
        },
        {
          file: 'bass-E2-4d272118.m4a',
          root: 40,
          lo: 38,
          hi: 41,
          seconds: 1.8
        },
        {
          file: 'bass-Gs2-cfa7eee6.m4a',
          root: 44,
          lo: 42,
          hi: 45,
          seconds: 1.8
        },
        {
          file: 'bass-C3-16ebb443.m4a',
          root: 48,
          lo: 46,
          hi: 49,
          seconds: 1.8
        },
        {
          file: 'bass-E3-0a90245f.m4a',
          root: 52,
          lo: 50,
          hi: 57,
          seconds: 1.8
        }
      ],
      fallback: 'string',
      core: true,
      gain: 1
    }
  },
  credits: [
    'Vibraphone, celesta, upright bass, woodblocks, claves and brush: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'
  ]
}
