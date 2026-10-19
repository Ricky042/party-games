// Pace. Every duration in this folder and in motion-dc.css is written at 1×; the game plays them at PACE (theatrical).
// MotionRoot sets --dc-speed to PACE, so CSS durations and the sequencer's clock stretch together.
export const PACE = 1.25
export const ms = (n: number) => Math.round(n * PACE)
export const prefersReduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Base durations (ms, at 1×). The event table in HANDOFF_DC_MOTION.md is this list. */
export const T = {
  stagger: 120,       // between small beats arriving together
  play: 440, land: 160, powerAt: 480,
  stampAt: 80, boughtOut: 320, boughtAt: 320,
  dealStep: 70, deal: 320, dealAt: 300,
  sweepStep: 50, sweep: 360,
  refillStep: 140, refillFly: 200, flip: 140,
  tear: 600, tearAt: 160,
  zip: 280, knock: 360,
  defeat: 1400, defeatOut: 900,
  reveal: 1400, attackLock: 900,
  page: 320, zoom: 300, reflow: 220,
  travel: 380,        // a +N POWER tag from the card to the count
} as const
