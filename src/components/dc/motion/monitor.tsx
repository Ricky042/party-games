// The motion monitor: a small panel over the DC game in solo test mode, the motion lab, or with ?dcmotion in the URL
// (or localStorage.dcMotionDebug = '1'). It shows what makes motion lag on a phone: dropped frames, how often the
// room updates and the screen re-measures, how long a move takes to write, taps refused while one was writing, and
// how each batch of beats started (at once, queued behind the last, or cutting it short).
// The game only bumps plain counters here (no React state), so watching costs the game nothing; the panel redraws
// itself twice a second.
import { useEffect, useRef, useState } from 'react'

/** ?dcmotion in the URL or localStorage.dcMotionDebug = '1' */
export const motionDebug = () => {
  try { return localStorage.getItem('dcMotionDebug') === '1' || location.search.includes('dcmotion') || location.hash.includes('dcmotion') } catch { return false }
}

const stats = {
  rooms: 0, roomAt: 0, roomGap: 0,
  syncs: 0, syncMs: 0, syncWorst: 0,
  writes: 0, writeMs: 0, writeWorst: 0, dropped: 0,
  batches: 0, queued: 0, cut: 0,
  last: '',
}

export const monitor = {
  /** the room changed (a Firebase update arrived, or a local write showed) */
  room() {
    const t = performance.now()
    if (stats.roomAt) stats.roomGap = t - stats.roomAt
    stats.roomAt = t
    stats.rooms++
  },
  /** the screen was measured and compared (once per render of the game screen) */
  sync(ms: number) {
    stats.syncs++
    stats.syncMs = ms
    stats.syncWorst = Math.max(stats.syncWorst, ms)
  },
  /** a move written: how long until Firebase took it */
  write(ms: number) {
    stats.writes++
    stats.writeMs = ms
    stats.writeWorst = Math.max(stats.writeWorst, ms)
  },
  /** a tap refused because the last move was still being written */
  dropped() { stats.dropped++ },
  /** a batch of beats planned: what it was and how long it runs */
  batch(kinds: string[], total: number) {
    stats.batches++
    stats.last = `${kinds.join(',') || '(layout)'} ${(total / 1000).toFixed(1)}s`
  },
  /** how a batch started while another was running: queued after it (ms waited), or cutting it short */
  overlap(how: 'queued' | 'cut', ms = 0) {
    if (how === 'queued') { stats.queued++; stats.last += ` · queued ${(ms / 1000).toFixed(1)}s` }
    else { stats.cut++; stats.last += ' · CUT the last' }
  },
}

function reset() {
  for (const k of Object.keys(stats) as (keyof typeof stats)[]) (stats as Record<string, unknown>)[k] = k === 'last' ? '' : 0
}

/** The panel. Tap it to fold it to one line; tap the folded line to open it; hold to reset the counts. */
export function MotionMonitor() {
  const [, tick] = useState(0)
  const [open, setOpen] = useState(true)
  const [frames, setFrames] = useState({ fps: 0, jank: 0, worst: 0 })

  useEffect(() => {
    // frame gaps over the last 10 s: a gap over 34 ms is at least one dropped frame at 60 Hz
    let raf = 0, lastT = 0
    const gaps: { t: number; g: number }[] = []
    const loop = (t: number) => {
      if (lastT) gaps.push({ t, g: t - lastT })
      lastT = t
      while (gaps.length && gaps[0].t < t - 10_000) gaps.shift()
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const show = window.setInterval(() => {
      const now = performance.now()
      const lastSec = gaps.filter(x => x.t > now - 1000)
      setFrames({
        fps: lastSec.length,
        jank: gaps.filter(x => x.g > 34).length,
        worst: Math.round(gaps.reduce((m, x) => Math.max(m, x.g), 0)),
      })
      tick(n => n + 1)
    }, 500)
    return () => { cancelAnimationFrame(raf); clearInterval(show) }
  }, [])

  const hold = useRef(0)
  const down = () => { hold.current = window.setTimeout(() => { reset(); hold.current = 0; tick(n => n + 1) }, 700) }
  const up = () => { if (hold.current) { clearTimeout(hold.current); hold.current = 0; setOpen(o => !o) } }

  const ms = (n: number) => `${Math.round(n)}ms`
  const since = stats.roomAt ? (performance.now() - stats.roomAt) / 1000 : 0
  const lines = open ? [
    `FPS ${frames.fps} · janky frames (10s) ${frames.jank} · worst ${frames.worst}ms`,
    `room updates ${stats.rooms} · gap ${ms(stats.roomGap)} · last ${since.toFixed(1)}s ago`,
    `screen measured ${stats.syncs}× · ${stats.syncMs.toFixed(1)}ms (worst ${stats.syncWorst.toFixed(1)})`,
    `write ${ms(stats.writeMs)} (worst ${ms(stats.writeWorst)}) · taps refused ${stats.dropped}`,
    `batches ${stats.batches} · queued ${stats.queued} · cut ${stats.cut}`,
    `last: ${stats.last || '—'}`,
  ] : [`FPS ${frames.fps} · jank ${frames.jank} · write ${ms(stats.writeMs)}`]

  return (
    <div onPointerDown={down} onPointerUp={up} onPointerCancel={() => { clearTimeout(hold.current); hold.current = 0 }}
      style={{ position: 'fixed', zIndex: 200, left: 4, right: open ? 4 : undefined, top: 'calc(2px + var(--pg-safe-top, env(safe-area-inset-top, 0px)))',
        padding: '4px 6px', borderRadius: 6, background: 'rgba(0,0,0,.72)', color: frames.jank > 5 ? '#ffb4a8' : '#d8f5d0',
        font: '10px/1.35 ui-monospace, Menlo, Consolas, monospace', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', userSelect: 'none', touchAction: 'manipulation' }}>
      {lines.map((l, i) => <div key={i} style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>)}
    </div>
  )
}
