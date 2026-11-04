// The game screen's motion layer: a box the size of the screen that holds the travelling pieces (ghosts) above the
// views, blocks taps during the big beats (a tap skips to the end), and can finish every running motion at once.
import React, { createContext, forwardRef, useCallback, useContext, useImperativeHandle, useRef, useState } from 'react'
import { PACE } from './timing'

export interface GhostApi { add(node: React.ReactNode): number; remove(id: number): void; clear(): void }
export interface MotionRootHandle { el: HTMLDivElement | null; ghosts: GhostApi; skip(): void }

/** Increments on every skip, so pieces with their own clocks (RollingNumber) jump to their end too. */
const SkipCtx = createContext(0)
export const useSkipCount = () => useContext(SkipCtx)

/** Finish every finite CSS animation under `root` that has already started. Animations created in this commit
 *  (a takeover mounting right now) are still pending and are left to play. Loops (rays, shimmer) are left alone. */
export function finishRunning(root: HTMLElement | null) {
  if (!root?.getAnimations) return
  for (const a of root.getAnimations({ subtree: true })) {
    const it = a.effect?.getComputedTiming().iterations
    if (a.pending || it === Infinity) continue
    try { a.finish() } catch { /* an animation with no end */ }
  }
}

export const MotionRoot = forwardRef<MotionRootHandle, {
  children: React.ReactNode
  /** Taps are blocked (and skip the beat) while a big beat plays. */
  locked: boolean
  onSkip: () => void
  /** An in-game "Reduce motion" setting; the OS setting works without it. */
  reduced?: boolean
}>(function MotionRoot({ children, locked, onSkip, reduced }, ref) {
  const el = useRef<HTMLDivElement>(null)
  const [ghosts, setGhosts] = useState<{ id: number; node: React.ReactNode }[]>([])
  const [skips, setSkips] = useState(0)
  const nextId = useRef(1)

  const skip = useCallback(() => { finishRunning(el.current); setGhosts([]); setSkips(s => s + 1) }, [])
  // One handle for the life of the screen ([] deps; `el` read when asked). A handle rebuilt on every render was
  // detached during each commit until this component's own layout effects ran, after the screen's: the screen's sync
  // found no root and skipped the beats, which then played on the next render (live: the write's ack, ~0.2 s later)
  // after the end state had been painted.
  useImperativeHandle(ref, () => ({
    get el() { return el.current },
    ghosts: {
      add: node => { const id = nextId.current++; setGhosts(g => [...g, { id, node }]); return id },
      remove: id => setGhosts(g => g.filter(x => x.id !== id)),
      clear: () => setGhosts([]),
    },
    skip,
  }), [skip])

  return (
    <SkipCtx.Provider value={skips}>
      <div ref={el} data-dc-reduced={reduced ? '' : undefined}
        // The screen's own height, not 100%: its parent in the app has none, and the takeovers are position: fixed, so
        // with only a takeover drawn the box (and the ghost layer's clip) would be 0 high and every ghost hidden.
        style={{ position: 'relative', width: '100%', height: 'var(--pg-app-h, 100dvh)', ['--dc-speed' as string]: PACE }}>
        {children}
        {/* Under every takeover and overlay (the attack, a reveal, a choice, an opened card, sheets: 43 and up) and above
            the screens: what happens on the table plays beneath a takeover, never over it. */}
        <div aria-hidden data-dc-ghosts="" style={{ position: 'absolute', inset: 0, zIndex: 42, pointerEvents: 'none', overflow: 'hidden' }}>
          {ghosts.map(g => <React.Fragment key={g.id}>{g.node}</React.Fragment>)}
        </div>
        {locked ? <div onPointerDown={e => {
          onSkip()
          // A mouse press that lands here and is released over what the skip uncovered (a button) never becomes a click:
          // the press and the release have different targets. Click that button for it, as a touch tap already does.
          if (e.pointerType !== 'mouse' || e.button !== 0) return
          window.addEventListener('pointerup', up => {
            const t = document.elementFromPoint(up.clientX, up.clientY)
            const b = t?.closest('button, [role="button"]')
            if (b instanceof HTMLElement) b.click()
          }, { once: true })
        }} style={{ position: 'absolute', inset: 0, zIndex: 71 }} /> : null}
      </div>
    </SkipCtx.Provider>
  )
})
