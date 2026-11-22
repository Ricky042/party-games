// War of Light's comic bank: recorded drums, brass, trumpet, an orchestra hit and an electric piano. Written by tools/audio/prep-comic.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const DC_COMIC_BANK: BankManifest = {
  id: 'dc-comic',
  base: '/audio/dc/comic/',
  instruments: {
    kick: {
      kind: 'oneshot',
      zones: [
        {
          file: 'kick-1-c785e48e.m4a',
          root: 36,
          lo: 29,
          hi: 43,
          rr: 1,
          seconds: 0.6
        },
        {
          file: 'kick-2-c234bdb2.m4a',
          root: 36,
          lo: 29,
          hi: 43,
          rr: 2,
          seconds: 0.6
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
          file: 'snare-1-0c8aa2d5.m4a',
          root: 38,
          lo: 31,
          hi: 45,
          rr: 1,
          seconds: 0.6
        },
        {
          file: 'snare-2-5e3a2752.m4a',
          root: 38,
          lo: 31,
          hi: 45,
          rr: 2,
          seconds: 0.6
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
          file: 'clap-1-295f4de4.m4a',
          root: 39,
          lo: 32,
          hi: 46,
          rr: 1,
          seconds: 0.5
        },
        {
          file: 'clap-2-e1d56a54.m4a',
          root: 39,
          lo: 32,
          hi: 46,
          rr: 2,
          seconds: 0.5
        }
      ],
      fallback: 'clap',
      core: true,
      gain: 1
    },
    hatC: {
      kind: 'oneshot',
      zones: [
        {
          file: 'hatC-1-f68e8698.m4a',
          root: 42,
          lo: 35,
          hi: 49,
          rr: 1,
          seconds: 0.15
        },
        {
          file: 'hatC-2-c981b43e.m4a',
          root: 42,
          lo: 35,
          hi: 49,
          rr: 2,
          seconds: 0.15
        },
        {
          file: 'hatC-3-4ef3b1e6.m4a',
          root: 42,
          lo: 35,
          hi: 49,
          rr: 3,
          seconds: 0.15
        }
      ],
      fallback: 'hat',
      core: true,
      gain: 1
    },
    hatO: {
      kind: 'oneshot',
      zones: [
        {
          file: 'hatO-1-20e02c53.m4a',
          root: 46,
          lo: 39,
          hi: 53,
          rr: 1,
          seconds: 0.7
        }
      ],
      fallback: 'hat',
      core: true,
      gain: 1
    },
    rim: {
      kind: 'oneshot',
      zones: [
        {
          file: 'rim-1-32b741e3.m4a',
          root: 37,
          lo: 30,
          hi: 44,
          rr: 1,
          seconds: 0.25
        },
        {
          file: 'rim-2-c030804d.m4a',
          root: 37,
          lo: 30,
          hi: 44,
          rr: 2,
          seconds: 0.25
        }
      ],
      fallback: 'rim',
      core: true,
      gain: 1
    },
    crash: {
      kind: 'oneshot',
      zones: [
        {
          file: 'crash-1-6c434489.m4a',
          root: 49,
          lo: 42,
          hi: 56,
          rr: 1,
          seconds: 2.8
        }
      ],
      fallback: 'crash',
      core: true,
      gain: 1
    },
    scratchIn: {
      kind: 'oneshot',
      zones: [
        {
          file: 'scratchIn-1-82fdb079.m4a',
          root: 29,
          lo: 22,
          hi: 36,
          rr: 1,
          seconds: 0.6
        }
      ],
      fallback: 'scratch',
      core: true,
      gain: 1
    },
    scratchOut: {
      kind: 'oneshot',
      zones: [
        {
          file: 'scratchOut-1-af2df2e1.m4a',
          root: 30,
          lo: 23,
          hi: 37,
          rr: 1,
          seconds: 0.6
        }
      ],
      fallback: 'scratch',
      core: true,
      gain: 1
    },
    brass: {
      kind: 'oneshot',
      zones: [
        {
          file: 'brass-G2-07d41ed9.m4a',
          root: 43,
          lo: 38,
          hi: 44,
          seconds: 1.2
        },
        {
          file: 'brass-B2-b04eacd4.m4a',
          root: 47,
          lo: 45,
          hi: 48,
          seconds: 1.2
        },
        {
          file: 'brass-Ds3-01819302.m4a',
          root: 51,
          lo: 49,
          hi: 52,
          seconds: 1.2
        },
        {
          file: 'brass-G3-d6c9a7ec.m4a',
          root: 55,
          lo: 53,
          hi: 56,
          seconds: 1.2
        },
        {
          file: 'brass-B3-b7a1c465.m4a',
          root: 59,
          lo: 57,
          hi: 60,
          seconds: 1.2
        },
        {
          file: 'brass-Ds4-7d694ecc.m4a',
          root: 63,
          lo: 61,
          hi: 64,
          seconds: 1.2
        },
        {
          file: 'brass-G4-c8a855fd.m4a',
          root: 67,
          lo: 65,
          hi: 68,
          seconds: 1.2
        },
        {
          file: 'brass-B4-0953e339.m4a',
          root: 71,
          lo: 69,
          hi: 72,
          seconds: 1.2
        },
        {
          file: 'brass-Ds5-e284735a.m4a',
          root: 75,
          lo: 73,
          hi: 76,
          seconds: 1.2
        },
        {
          file: 'brass-G5-b7f86820.m4a',
          root: 79,
          lo: 77,
          hi: 80,
          seconds: 1.2
        },
        {
          file: 'brass-B5-89dad623.m4a',
          root: 83,
          lo: 81,
          hi: 88,
          seconds: 1.2
        }
      ],
      fallback: 'horn',
      core: true,
      gain: 1
    },
    trumpet: {
      kind: 'oneshot',
      zones: [
        {
          file: 'trumpet-G3-3b3fc42d.m4a',
          root: 55,
          lo: 50,
          hi: 56,
          seconds: 1
        },
        {
          file: 'trumpet-B3-6aece1da.m4a',
          root: 59,
          lo: 57,
          hi: 60,
          seconds: 1
        },
        {
          file: 'trumpet-Ds4-78c0301f.m4a',
          root: 63,
          lo: 61,
          hi: 64,
          seconds: 1
        },
        {
          file: 'trumpet-G4-3b932972.m4a',
          root: 67,
          lo: 65,
          hi: 68,
          seconds: 1
        },
        {
          file: 'trumpet-B4-b6869915.m4a',
          root: 71,
          lo: 69,
          hi: 72,
          seconds: 1
        },
        {
          file: 'trumpet-Ds5-52ff75e9.m4a',
          root: 75,
          lo: 73,
          hi: 76,
          seconds: 1
        },
        {
          file: 'trumpet-G5-fd90ad33.m4a',
          root: 79,
          lo: 77,
          hi: 80,
          seconds: 1
        },
        {
          file: 'trumpet-B5-ea608d64.m4a',
          root: 83,
          lo: 81,
          hi: 84,
          seconds: 1
        },
        {
          file: 'trumpet-Ds6-9467f9b3.m4a',
          root: 87,
          lo: 85,
          hi: 92,
          seconds: 1
        }
      ],
      fallback: 'lead',
      core: true,
      gain: 1
    },
    orchHit: {
      kind: 'oneshot',
      zones: [
        {
          file: 'orchHit-G2-7008ae88.m4a',
          root: 43,
          lo: 38,
          hi: 44,
          seconds: 1.4
        },
        {
          file: 'orchHit-B2-65741f5a.m4a',
          root: 47,
          lo: 45,
          hi: 48,
          seconds: 1.4
        },
        {
          file: 'orchHit-Ds3-3a9187a5.m4a',
          root: 51,
          lo: 49,
          hi: 52,
          seconds: 1.4
        },
        {
          file: 'orchHit-G3-6dc925d6.m4a',
          root: 55,
          lo: 53,
          hi: 56,
          seconds: 1.4
        },
        {
          file: 'orchHit-B3-18bffa7f.m4a',
          root: 59,
          lo: 57,
          hi: 60,
          seconds: 1.4
        },
        {
          file: 'orchHit-Ds4-57fcce6d.m4a',
          root: 63,
          lo: 61,
          hi: 64,
          seconds: 1.4
        },
        {
          file: 'orchHit-G4-b929e257.m4a',
          root: 67,
          lo: 65,
          hi: 68,
          seconds: 1.4
        },
        {
          file: 'orchHit-B4-d70137bb.m4a',
          root: 71,
          lo: 69,
          hi: 72,
          seconds: 1.4
        },
        {
          file: 'orchHit-Ds5-af9925fa.m4a',
          root: 75,
          lo: 73,
          hi: 76,
          seconds: 1.4
        },
        {
          file: 'orchHit-G5-bb669c92.m4a',
          root: 79,
          lo: 77,
          hi: 84,
          seconds: 1.4
        }
      ],
      fallback: 'horn',
      core: true,
      gain: 1
    },
    keys: {
      kind: 'oneshot',
      zones: [
        {
          file: 'keys-G2-2622a1ed.m4a',
          root: 43,
          lo: 38,
          hi: 44,
          seconds: 3.5
        },
        {
          file: 'keys-B2-a32e7faf.m4a',
          root: 47,
          lo: 45,
          hi: 48,
          seconds: 3.5
        },
        {
          file: 'keys-Ds3-8d14d96b.m4a',
          root: 51,
          lo: 49,
          hi: 52,
          seconds: 3.5
        },
        {
          file: 'keys-G3-48aa8b7a.m4a',
          root: 55,
          lo: 53,
          hi: 56,
          seconds: 3.5
        },
        {
          file: 'keys-B3-d1c801df.m4a',
          root: 59,
          lo: 57,
          hi: 60,
          seconds: 3.5
        },
        {
          file: 'keys-Ds4-dfc12880.m4a',
          root: 63,
          lo: 61,
          hi: 64,
          seconds: 3.5
        },
        {
          file: 'keys-G4-a92b020a.m4a',
          root: 67,
          lo: 65,
          hi: 68,
          seconds: 3.5
        },
        {
          file: 'keys-B4-ba160441.m4a',
          root: 71,
          lo: 69,
          hi: 72,
          seconds: 3.5
        },
        {
          file: 'keys-Ds5-a4e61da7.m4a',
          root: 75,
          lo: 73,
          hi: 76,
          seconds: 3.5
        },
        {
          file: 'keys-G5-987a645a.m4a',
          root: 79,
          lo: 77,
          hi: 84,
          seconds: 3.5
        }
      ],
      fallback: 'fm',
      core: true,
      gain: 1
    }
  },
  credits: [
    'Drums, brass, trumpet, orchestra hit and electric piano: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'
  ]
}
