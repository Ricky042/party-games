// A short chime when this phone's player has to do something (the user's request, #237): your turn starting, an attack
// on its way to you, a question for you that you didn't cause (a Defense, a First Appearance, The Joker's pass, a card
// of another player's). Drawn with the Web Audio API: no sound files. A phone allows sound only after a tap, so the
// first tap anywhere unlocks it; until then, and while the app is hidden, nothing plays.

let ctx: AudioContext | null = null
let listening = false

function unlock() {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch { /* no sound on this phone */ }
}

/** Listen for the first taps that let sound play (once per page). */
export function armSound() {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('pointerdown', unlock, { passive: true })
  window.addEventListener('keydown', unlock)
}

/** `turn`: your turn (three rising notes); `call`: something to answer (two quick notes, higher). */
export function chime(kind: 'turn' | 'call') {
  if (!ctx || ctx.state !== 'running' || document.hidden) return
  const notes = kind === 'turn' ? [523.25, 659.25, 783.99] : [880, 1174.66]
  const gap = kind === 'turn' ? 0.11 : 0.09
  const t0 = ctx.currentTime + 0.02
  notes.forEach((f, i) => {
    const o = ctx!.createOscillator(), g = ctx!.createGain()
    o.type = 'triangle'
    o.frequency.value = f
    const t = t0 + i * gap
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.18, t + 0.012)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.32)
    o.connect(g).connect(ctx!.destination)
    o.start(t)
    o.stop(t + 0.34)
  })
}
