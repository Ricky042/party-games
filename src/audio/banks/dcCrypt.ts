// War of Light's crypt bank: organ, tubular bell, choir, xylophone, music box, harpsichord and drums for the keywords. Written by tools/audio/prep-crypt.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const DC_CRYPT_BANK: BankManifest = {
  id: 'dc-crypt',
  base: '/audio/dc/crypt/',
  instruments: {
    bassDrum: {
      kind: 'oneshot',
      zones: [
        {
          file: 'bassDrum-1-4c273ea8.m4a',
          root: 36,
          lo: 29,
          hi: 43,
          rr: 1,
          seconds: 1.4
        }
      ],
      fallback: 'timp',
      core: true,
      gain: 1
    },
    tomLo: {
      kind: 'oneshot',
      zones: [
        {
          file: 'tomLo-1-e63509b0.m4a',
          root: 41,
          lo: 34,
          hi: 48,
          rr: 1,
          seconds: 0.8
        }
      ],
      fallback: 'timp',
      core: true,
      gain: 1
    },
    organ: {
      kind: 'oneshot',
      zones: [
        {
          file: 'organ-G1-6c46fdf4.m4a',
          root: 31,
          lo: 26,
          hi: 33,
          seconds: 2.6
        },
        {
          file: 'organ-Cs2-5f35257b.m4a',
          root: 37,
          lo: 34,
          hi: 39,
          seconds: 2.6
        },
        {
          file: 'organ-G2-d391da35.m4a',
          root: 43,
          lo: 40,
          hi: 45,
          seconds: 2.6
        },
        {
          file: 'organ-Cs3-54f8fbb1.m4a',
          root: 49,
          lo: 46,
          hi: 51,
          seconds: 2.6
        },
        {
          file: 'organ-G3-fb3be84d.m4a',
          root: 55,
          lo: 52,
          hi: 57,
          seconds: 2.6
        },
        {
          file: 'organ-Cs4-0df298ba.m4a',
          root: 61,
          lo: 58,
          hi: 63,
          seconds: 2.6
        },
        {
          file: 'organ-G4-6a88991c.m4a',
          root: 67,
          lo: 64,
          hi: 69,
          seconds: 2.6
        },
        {
          file: 'organ-Cs5-408123fc.m4a',
          root: 73,
          lo: 70,
          hi: 75,
          seconds: 2.6
        },
        {
          file: 'organ-G5-835c2d23.m4a',
          root: 79,
          lo: 76,
          hi: 84,
          seconds: 2.6
        }
      ],
      fallback: 'ensemble',
      core: true,
      gain: 1
    },
    tubBell: {
      kind: 'oneshot',
      zones: [
        {
          file: 'tubBell-G2-69795e4d.m4a',
          root: 43,
          lo: 38,
          hi: 45,
          seconds: 3
        },
        {
          file: 'tubBell-Cs3-2732f686.m4a',
          root: 49,
          lo: 46,
          hi: 51,
          seconds: 3
        },
        {
          file: 'tubBell-G3-5d21fbad.m4a',
          root: 55,
          lo: 52,
          hi: 57,
          seconds: 3
        },
        {
          file: 'tubBell-Cs4-ca79adcb.m4a',
          root: 61,
          lo: 58,
          hi: 63,
          seconds: 3
        },
        {
          file: 'tubBell-G4-058d27f0.m4a',
          root: 67,
          lo: 64,
          hi: 69,
          seconds: 3
        },
        {
          file: 'tubBell-Cs5-eea6e308.m4a',
          root: 73,
          lo: 70,
          hi: 75,
          seconds: 3
        },
        {
          file: 'tubBell-G5-d96abef3.m4a',
          root: 79,
          lo: 76,
          hi: 84,
          seconds: 3
        }
      ],
      fallback: 'bell',
      core: true,
      gain: 1
    },
    choirAh: {
      kind: 'oneshot',
      zones: [
        {
          file: 'choirAh-C3-70842148.m4a',
          root: 48,
          lo: 43,
          hi: 50,
          seconds: 2
        },
        {
          file: 'choirAh-Fs3-8af4fcc4.m4a',
          root: 54,
          lo: 51,
          hi: 56,
          seconds: 2
        },
        {
          file: 'choirAh-C4-aef0b891.m4a',
          root: 60,
          lo: 57,
          hi: 62,
          seconds: 2
        },
        {
          file: 'choirAh-Fs4-98003600.m4a',
          root: 66,
          lo: 63,
          hi: 68,
          seconds: 2
        },
        {
          file: 'choirAh-C5-97265be9.m4a',
          root: 72,
          lo: 69,
          hi: 74,
          seconds: 2
        },
        {
          file: 'choirAh-Fs5-d477327c.m4a',
          root: 78,
          lo: 75,
          hi: 83,
          seconds: 2
        }
      ],
      fallback: 'formantChoir',
      core: true,
      gain: 1
    },
    choirOo: {
      kind: 'oneshot',
      zones: [
        {
          file: 'choirOo-C3-badff803.m4a',
          root: 48,
          lo: 43,
          hi: 50,
          seconds: 2
        },
        {
          file: 'choirOo-Fs3-c3bc3874.m4a',
          root: 54,
          lo: 51,
          hi: 56,
          seconds: 2
        },
        {
          file: 'choirOo-C4-7d8bdea0.m4a',
          root: 60,
          lo: 57,
          hi: 62,
          seconds: 2
        },
        {
          file: 'choirOo-Fs4-8d1ee9cf.m4a',
          root: 66,
          lo: 63,
          hi: 68,
          seconds: 2
        },
        {
          file: 'choirOo-C5-583009d2.m4a',
          root: 72,
          lo: 69,
          hi: 74,
          seconds: 2
        },
        {
          file: 'choirOo-Fs5-3da4a972.m4a',
          root: 78,
          lo: 75,
          hi: 83,
          seconds: 2
        }
      ],
      fallback: 'formantChoir',
      core: true,
      gain: 1
    },
    xylo: {
      kind: 'oneshot',
      zones: [
        {
          file: 'xylo-G3-f17d6147.m4a',
          root: 55,
          lo: 50,
          hi: 57,
          seconds: 0.6
        },
        {
          file: 'xylo-Cs4-f72f4a6d.m4a',
          root: 61,
          lo: 58,
          hi: 63,
          seconds: 0.6
        },
        {
          file: 'xylo-G4-227a69fd.m4a',
          root: 67,
          lo: 64,
          hi: 69,
          seconds: 0.6
        },
        {
          file: 'xylo-Cs5-35d603eb.m4a',
          root: 73,
          lo: 70,
          hi: 75,
          seconds: 0.6
        },
        {
          file: 'xylo-G5-843f3b61.m4a',
          root: 79,
          lo: 76,
          hi: 81,
          seconds: 0.6
        },
        {
          file: 'xylo-Cs6-6f1f57ad.m4a',
          root: 85,
          lo: 82,
          hi: 87,
          seconds: 0.6
        },
        {
          file: 'xylo-G6-4b63329c.m4a',
          root: 91,
          lo: 88,
          hi: 96,
          seconds: 0.6
        }
      ],
      fallback: 'marimba',
      core: true,
      gain: 1
    },
    musicBox: {
      kind: 'oneshot',
      zones: [
        {
          file: 'musicBox-G4-72296f8f.m4a',
          root: 67,
          lo: 62,
          hi: 69,
          seconds: 1.6
        },
        {
          file: 'musicBox-Cs5-b283adca.m4a',
          root: 73,
          lo: 70,
          hi: 75,
          seconds: 1.6
        },
        {
          file: 'musicBox-G5-00ce0d19.m4a',
          root: 79,
          lo: 76,
          hi: 81,
          seconds: 1.6
        },
        {
          file: 'musicBox-Cs6-fad2e2d8.m4a',
          root: 85,
          lo: 82,
          hi: 87,
          seconds: 1.6
        },
        {
          file: 'musicBox-G6-3bba8474.m4a',
          root: 91,
          lo: 88,
          hi: 93,
          seconds: 1.6
        },
        {
          file: 'musicBox-Cs7-a51ffe9a.m4a',
          root: 97,
          lo: 94,
          hi: 102,
          seconds: 1.6
        }
      ],
      fallback: 'bell',
      core: true,
      gain: 1
    },
    harpsi: {
      kind: 'oneshot',
      zones: [
        {
          file: 'harpsi-G2-8420dd8d.m4a',
          root: 43,
          lo: 38,
          hi: 45,
          seconds: 1.2
        },
        {
          file: 'harpsi-Cs3-142aee43.m4a',
          root: 49,
          lo: 46,
          hi: 51,
          seconds: 1.2
        },
        {
          file: 'harpsi-G3-5b7f18fd.m4a',
          root: 55,
          lo: 52,
          hi: 57,
          seconds: 1.2
        },
        {
          file: 'harpsi-Cs4-93e5b811.m4a',
          root: 61,
          lo: 58,
          hi: 63,
          seconds: 1.2
        },
        {
          file: 'harpsi-G4-9e6f8795.m4a',
          root: 67,
          lo: 64,
          hi: 69,
          seconds: 1.2
        },
        {
          file: 'harpsi-Cs5-7082d691.m4a',
          root: 73,
          lo: 70,
          hi: 75,
          seconds: 1.2
        },
        {
          file: 'harpsi-G5-0d100850.m4a',
          root: 79,
          lo: 76,
          hi: 84,
          seconds: 1.2
        }
      ],
      fallback: 'marimba',
      core: true,
      gain: 1
    }
  },
  credits: [
    'Organ, tubular bell, choir, xylophone, music box, harpsichord and drums: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'
  ]
}
