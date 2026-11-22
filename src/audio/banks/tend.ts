// Tend's recorded-instrument bank: a soft piano, a Rhodes-style electric piano and a recorded hang drum. Written by tools/audio/prep-tend.mjs; do not edit by hand.
import type { BankManifest } from '../bank'

export const TEND_BANK: BankManifest = {
  id: 'tend',
  base: '/audio/tend/',
  instruments: {
    piano: {
      kind: 'oneshot',
      zones: [
        {
          file: 'piano-C2-34659549.m4a',
          root: 36,
          lo: 34,
          hi: 37,
          seconds: 6.5
        },
        {
          file: 'piano-E2-39e81543.m4a',
          root: 40,
          lo: 38,
          hi: 41,
          seconds: 6.5
        },
        {
          file: 'piano-Gs2-e4e465ff.m4a',
          root: 44,
          lo: 42,
          hi: 45,
          seconds: 6.5
        },
        {
          file: 'piano-C3-6020ef7f.m4a',
          root: 48,
          lo: 46,
          hi: 49,
          seconds: 6.5
        },
        {
          file: 'piano-E3-c110d2c8.m4a',
          root: 52,
          lo: 50,
          hi: 53,
          seconds: 6.5
        },
        {
          file: 'piano-Gs3-effe880e.m4a',
          root: 56,
          lo: 54,
          hi: 57,
          seconds: 6.5
        },
        {
          file: 'piano-C4-10e45be2.m4a',
          root: 60,
          lo: 58,
          hi: 61,
          seconds: 6.5
        },
        {
          file: 'piano-E4-e7bf2a97.m4a',
          root: 64,
          lo: 62,
          hi: 65,
          seconds: 6.5
        },
        {
          file: 'piano-Gs4-a004af4e.m4a',
          root: 68,
          lo: 66,
          hi: 69,
          seconds: 6.5
        },
        {
          file: 'piano-C5-3ac36daa.m4a',
          root: 72,
          lo: 70,
          hi: 73,
          seconds: 6.5
        },
        {
          file: 'piano-E5-212c6115.m4a',
          root: 76,
          lo: 74,
          hi: 77,
          seconds: 6.5
        },
        {
          file: 'piano-Gs5-a5929f8d.m4a',
          root: 80,
          lo: 78,
          hi: 81,
          seconds: 6.5
        },
        {
          file: 'piano-C6-147f1d21.m4a',
          root: 84,
          lo: 82,
          hi: 85,
          seconds: 6.5
        },
        {
          file: 'piano-E6-17929a9e.m4a',
          root: 88,
          lo: 86,
          hi: 89,
          seconds: 6.5
        },
        {
          file: 'piano-Gs6-00494375.m4a',
          root: 92,
          lo: 90,
          hi: 93,
          seconds: 6.5
        },
        {
          file: 'piano-C7-efd5978f.m4a',
          root: 96,
          lo: 94,
          hi: 98,
          seconds: 6.5
        }
      ],
      fallback: 'marimba',
      core: true,
      gain: 1
    },
    rhodes: {
      kind: 'oneshot',
      zones: [
        {
          file: 'rhodes-C2-28bad6ae.m4a',
          root: 36,
          lo: 34,
          hi: 37,
          seconds: 5
        },
        {
          file: 'rhodes-E2-17373b18.m4a',
          root: 40,
          lo: 38,
          hi: 41,
          seconds: 5
        },
        {
          file: 'rhodes-Gs2-2ae4c301.m4a',
          root: 44,
          lo: 42,
          hi: 45,
          seconds: 5
        },
        {
          file: 'rhodes-C3-f679a69d.m4a',
          root: 48,
          lo: 46,
          hi: 49,
          seconds: 5
        },
        {
          file: 'rhodes-E3-819380ad.m4a',
          root: 52,
          lo: 50,
          hi: 53,
          seconds: 5
        },
        {
          file: 'rhodes-Gs3-b0123528.m4a',
          root: 56,
          lo: 54,
          hi: 57,
          seconds: 5
        },
        {
          file: 'rhodes-C4-80826085.m4a',
          root: 60,
          lo: 58,
          hi: 61,
          seconds: 5
        },
        {
          file: 'rhodes-E4-bfc5251a.m4a',
          root: 64,
          lo: 62,
          hi: 65,
          seconds: 5
        },
        {
          file: 'rhodes-Gs4-c429756b.m4a',
          root: 68,
          lo: 66,
          hi: 69,
          seconds: 5
        },
        {
          file: 'rhodes-C5-9a675f20.m4a',
          root: 72,
          lo: 70,
          hi: 73,
          seconds: 5
        },
        {
          file: 'rhodes-E5-011145d7.m4a',
          root: 76,
          lo: 74,
          hi: 77,
          seconds: 5
        },
        {
          file: 'rhodes-Gs5-aa1d4e3c.m4a',
          root: 80,
          lo: 78,
          hi: 81,
          seconds: 5
        },
        {
          file: 'rhodes-C6-fea28450.m4a',
          root: 84,
          lo: 82,
          hi: 86,
          seconds: 5
        }
      ],
      fallback: 'fm',
      core: true,
      gain: 1
    },
    hang: {
      kind: 'oneshot',
      zones: [
        {
          file: 'hang-A3-1-304b2d25.m4a',
          root: 57,
          lo: 55,
          hi: 59,
          rr: 1,
          seconds: 2.04
        },
        {
          file: 'hang-A3-2-7fed3d96.m4a',
          root: 57,
          lo: 55,
          hi: 59,
          rr: 2,
          seconds: 3.4
        },
        {
          file: 'hang-A3-3-a48c4d97.m4a',
          root: 57,
          lo: 55,
          hi: 59,
          rr: 3,
          seconds: 2.67
        },
        {
          file: 'hang-A3-4-73be3987.m4a',
          root: 57,
          lo: 55,
          hi: 59,
          rr: 4,
          seconds: 4.7
        },
        {
          file: 'hang-D4-1-3eb299f3.m4a',
          root: 62,
          lo: 60,
          hi: 64,
          rr: 1,
          seconds: 3.4
        },
        {
          file: 'hang-D4-2-02499827.m4a',
          root: 62,
          lo: 60,
          hi: 64,
          rr: 2,
          seconds: 2.63
        },
        {
          file: 'hang-D4-3-4231b593.m4a',
          root: 62,
          lo: 60,
          hi: 64,
          rr: 3,
          seconds: 2.38
        },
        {
          file: 'hang-D4-4-a26485a4.m4a',
          root: 62,
          lo: 60,
          hi: 64,
          rr: 4,
          seconds: 2.54
        },
        {
          file: 'hang-E4-1-2c1cd35e.m4a',
          root: 64,
          lo: 62,
          hi: 66,
          rr: 1,
          seconds: 4.2
        },
        {
          file: 'hang-E4-2-35e1ef1f.m4a',
          root: 64,
          lo: 62,
          hi: 66,
          rr: 2,
          seconds: 4.3
        },
        {
          file: 'hang-E4-3-db544116.m4a',
          root: 64,
          lo: 62,
          hi: 66,
          rr: 3,
          seconds: 3.6
        },
        {
          file: 'hang-E4-4-19772ab3.m4a',
          root: 64,
          lo: 62,
          hi: 66,
          rr: 4,
          seconds: 3.7
        },
        {
          file: 'hang-F4-1-5edbe0cb.m4a',
          root: 65,
          lo: 63,
          hi: 67,
          rr: 1,
          seconds: 3.7
        },
        {
          file: 'hang-F4-2-32b4804f.m4a',
          root: 65,
          lo: 63,
          hi: 67,
          rr: 2,
          seconds: 3.2
        },
        {
          file: 'hang-F4-3-8ac43fe7.m4a',
          root: 65,
          lo: 63,
          hi: 67,
          rr: 3,
          seconds: 3.7
        },
        {
          file: 'hang-F4-4-299962ad.m4a',
          root: 65,
          lo: 63,
          hi: 67,
          rr: 4,
          seconds: 3.7
        },
        {
          file: 'hang-G4-1-1e71b28a.m4a',
          root: 67,
          lo: 65,
          hi: 69,
          rr: 1,
          seconds: 2.43
        },
        {
          file: 'hang-G4-2-4cec218a.m4a',
          root: 67,
          lo: 65,
          hi: 69,
          rr: 2,
          seconds: 2.74
        },
        {
          file: 'hang-G4-3-d5570052.m4a',
          root: 67,
          lo: 65,
          hi: 69,
          rr: 3,
          seconds: 2
        },
        {
          file: 'hang-G4-4-9010a69a.m4a',
          root: 67,
          lo: 65,
          hi: 69,
          rr: 4,
          seconds: 2.31
        },
        {
          file: 'hang-A4-1-845f0d50.m4a',
          root: 69,
          lo: 67,
          hi: 71,
          rr: 1,
          seconds: 3.8
        },
        {
          file: 'hang-A4-2-d52016ab.m4a',
          root: 69,
          lo: 67,
          hi: 71,
          rr: 2,
          seconds: 3.1
        },
        {
          file: 'hang-A4-3-999b1d16.m4a',
          root: 69,
          lo: 67,
          hi: 71,
          rr: 3,
          seconds: 2.96
        },
        {
          file: 'hang-A4-4-b85be473.m4a',
          root: 69,
          lo: 67,
          hi: 71,
          rr: 4,
          seconds: 4
        },
        {
          file: 'hang-Bb4-1-aafd355c.m4a',
          root: 70,
          lo: 68,
          hi: 72,
          rr: 1,
          seconds: 2.46
        },
        {
          file: 'hang-Bb4-2-881e88f9.m4a',
          root: 70,
          lo: 68,
          hi: 72,
          rr: 2,
          seconds: 2.68
        },
        {
          file: 'hang-Bb4-3-8fe298f0.m4a',
          root: 70,
          lo: 68,
          hi: 72,
          rr: 3,
          seconds: 2.58
        },
        {
          file: 'hang-Bb4-4-5cbffe5e.m4a',
          root: 70,
          lo: 68,
          hi: 72,
          rr: 4,
          seconds: 2.21
        },
        {
          file: 'hang-C5-1-fa2656af.m4a',
          root: 72,
          lo: 70,
          hi: 74,
          rr: 1,
          seconds: 2.79
        },
        {
          file: 'hang-C5-2-1b521dcf.m4a',
          root: 72,
          lo: 70,
          hi: 74,
          rr: 2,
          seconds: 3.4
        },
        {
          file: 'hang-C5-3-cc4c5336.m4a',
          root: 72,
          lo: 70,
          hi: 74,
          rr: 3,
          seconds: 1.93
        },
        {
          file: 'hang-C5-4-d011daa8.m4a',
          root: 72,
          lo: 70,
          hi: 74,
          rr: 4,
          seconds: 3.2
        },
        {
          file: 'hang-D5-1-6bb79400.m4a',
          root: 74,
          lo: 72,
          hi: 76,
          rr: 1,
          seconds: 2.65
        },
        {
          file: 'hang-D5-2-69612e25.m4a',
          root: 74,
          lo: 72,
          hi: 76,
          rr: 2,
          seconds: 2.98
        },
        {
          file: 'hang-D5-3-22127db3.m4a',
          root: 74,
          lo: 72,
          hi: 76,
          rr: 3,
          seconds: 1.69
        },
        {
          file: 'hang-D5-4-9ec513f2.m4a',
          root: 74,
          lo: 72,
          hi: 76,
          rr: 4,
          seconds: 2.35
        }
      ],
      fallback: 'marimba',
      core: true,
      gain: 1
    },
    mumi: {
      kind: 'oneshot',
      zones: [
        {
          file: 'mumi-Cs3-685a4e32.m4a',
          root: 49,
          lo: 48,
          hi: 50,
          seconds: 5.7
        },
        {
          file: 'mumi-Ds3-3de359c4.m4a',
          root: 51,
          lo: 50,
          hi: 52,
          seconds: 5.7
        },
        {
          file: 'mumi-F3-86922c61.m4a',
          root: 53,
          lo: 52,
          hi: 54,
          seconds: 7
        },
        {
          file: 'mumi-G3-113c2a53.m4a',
          root: 55,
          lo: 54,
          hi: 56,
          seconds: 6.5
        },
        {
          file: 'mumi-Gs3-a5750d42.m4a',
          root: 56,
          lo: 55,
          hi: 57,
          seconds: 6.2
        },
        {
          file: 'mumi-C4-dc021afc.m4a',
          root: 60,
          lo: 59,
          hi: 61,
          seconds: 6
        },
        {
          file: 'mumi-Ds4-ef58053c.m4a',
          root: 63,
          lo: 62,
          hi: 64,
          seconds: 6.8
        },
        {
          file: 'mumi-F4-11b0f7da.m4a',
          root: 65,
          lo: 64,
          hi: 66,
          seconds: 5.7
        },
        {
          file: 'mumi-G4-90ced8a7.m4a',
          root: 67,
          lo: 66,
          hi: 68,
          seconds: 5.6
        },
        {
          file: 'mumi-Gs4-bf2475ed.m4a',
          root: 68,
          lo: 67,
          hi: 69,
          seconds: 6.9
        },
        {
          file: 'mumi-C5-3bb4b683.m4a',
          root: 72,
          lo: 71,
          hi: 73,
          seconds: 8
        }
      ],
      fallback: 'marimba',
      core: true,
      gain: 1
    },
    aria: {
      kind: 'oneshot',
      zones: [
        {
          file: 'aria-A2-60b216fe.m4a',
          root: 45,
          lo: 43,
          hi: 46,
          seconds: 8
        },
        {
          file: 'aria-C3-833fb92a.m4a',
          root: 48,
          lo: 47,
          hi: 49,
          seconds: 8
        },
        {
          file: 'aria-Ds3-07e20266.m4a',
          root: 51,
          lo: 50,
          hi: 52,
          seconds: 8
        },
        {
          file: 'aria-Fs3-7134cf4b.m4a',
          root: 54,
          lo: 53,
          hi: 55,
          seconds: 8
        },
        {
          file: 'aria-A3-b10786f3.m4a',
          root: 57,
          lo: 56,
          hi: 58,
          seconds: 8
        },
        {
          file: 'aria-C4-71212b9c.m4a',
          root: 60,
          lo: 59,
          hi: 61,
          seconds: 8
        },
        {
          file: 'aria-Ds4-5004b803.m4a',
          root: 63,
          lo: 62,
          hi: 64,
          seconds: 8
        },
        {
          file: 'aria-Fs4-34c1458b.m4a',
          root: 66,
          lo: 65,
          hi: 67,
          seconds: 8
        },
        {
          file: 'aria-A4-b7f4cd01.m4a',
          root: 69,
          lo: 68,
          hi: 70,
          seconds: 8
        },
        {
          file: 'aria-C5-afb33d71.m4a',
          root: 72,
          lo: 71,
          hi: 73,
          seconds: 8
        },
        {
          file: 'aria-Ds5-ad86dbbd.m4a',
          root: 75,
          lo: 74,
          hi: 76,
          seconds: 8
        },
        {
          file: 'aria-Fs5-5e6e6b0a.m4a',
          root: 78,
          lo: 77,
          hi: 79,
          seconds: 8
        },
        {
          file: 'aria-A5-66678ec9.m4a',
          root: 81,
          lo: 80,
          hi: 82,
          seconds: 8
        },
        {
          file: 'aria-C6-26f34a98.m4a',
          root: 84,
          lo: 83,
          hi: 86,
          seconds: 8
        }
      ],
      fallback: 'marimba',
      core: true,
      gain: 1
    }
  },
  credits: [
    'Mumi sHP handpan and Aria Math Hand Pan soundfont (supplied by the user; licences to confirm before release). Hang drum: FreePats Hang (D minor), recorded 2017 by Gonzalo and Roberto, performed by Mar, CC0 1.0 public domain dedication. Piano and electric piano: MuseScore_General soundfont, MIT licence (FluidR3 by Frank Wen, FluidR3Mono by Michael Cowgill, MuseScore_General by S. Christian Collins), rendered with FluidSynth (LGPL, a tool and not shipped)'
  ]
}
