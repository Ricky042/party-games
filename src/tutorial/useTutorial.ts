// The tutorial's engine: which step it's on, the table under it, and when the guide may show. The screen reports when
// it has settled (nothing playing); a change of the table counts as unsettled until its beats have begun, so the guide
// never shows over a move that's about to play.
import { useCallback, useEffect, useRef, useState } from 'react'
import type { TutorialDef } from './types'
import { clearProgress, loadProgress, saveProgress } from './progress'

export interface TutorialRun<S> {
  st: S
  stRef: { current: S }
  k: number
  /** the screen's own key: a new one on Start again, so nothing of the last run carries over */
  round: number
  /** the guide may show */
  showGuide: boolean
  /** after the last step: the guide is gone and the game goes on */
  freePlay: boolean
  /** counts the taps the guide turned away, so it can nudge once for each */
  nudges: number
  onSettled: (settled: boolean) => void
  /** the screen's move: kept if it's the one asked for (or anything, in free play) */
  apply: (next: S) => void
  next: () => void
  back: (() => void) | null
  restart: () => void
  playOn: () => void
  nudge: () => void
}

export function useTutorial<S>({ def, bot, freeBot, myMove }: {
  def: TutorialDef<S>
  /** the other player's scripted move or choice; null when it's yours */
  bot: (st: S) => S | null
  /** the other player once the tutorial's done */
  freeBot: (st: S) => S | null
  /** your move, nothing left for them to do: a watch step is over */
  myMove: (st: S) => boolean
}): TutorialRun<S> {
  const [init] = useState(() => {
    const saved = loadProgress<S>(def.game)
    return saved && !saved.done && saved.step < def.steps.length ? saved : { step: 0, st: def.start() }
  })
  const [k, setKRaw] = useState(init.step)
  // the step and free play through refs too: a screen may still hold an earlier render's write (the DC screen's Play All
  // runs on across renders), and it must be judged against the step as it is now
  const kRef = useRef(k)
  const setK = (n: number) => { kRef.current = n; setKRaw(n) }
  const [st, setStRaw] = useState<S>(init.st)
  const [round, setRound] = useState(0)
  const [freePlay, setFreePlayRaw] = useState(false)
  const freeRef = useRef(freePlay)
  const setFreePlay = (on: boolean) => { freeRef.current = on; setFreePlayRaw(on) }
  const [nudges, setNudges] = useState(0)
  const [settled, setSettled] = useState(false)
  // a change not yet seen to start playing: the guide waits (at most 900 ms, for a change with no beats)
  const [fresh, setFresh] = useState(false)
  const stRef = useRef(st)
  stRef.current = st
  const setSt = useCallback((next: S) => { stRef.current = next; setStRaw(next); setFresh(true) }, [])
  useEffect(() => {
    if (!fresh) return
    if (!settled) { setFresh(false); return }
    const t = window.setTimeout(() => setFresh(false), 900)
    return () => clearTimeout(t)
  }, [fresh, settled])
  const [held, setHeld] = useState(false)
  useEffect(() => {
    const sel = def.hold
    if (!sel) return
    const t = window.setInterval(() => setHeld(!!document.querySelector(sel)), 250)
    return () => clearInterval(t)
  }, [def.hold])
  const quiet = settled && !fresh && !held
  const step = def.steps[Math.min(k, def.steps.length - 1)]

  // on to the next step; one with a table of its own starts on it, the screen remounted
  const advance = () => {
    const from = kRef.current
    const to = def.steps[from + 1]
    if (to?.table) {
      const s = to.table()
      stRef.current = s
      setStRaw(s); setFresh(false); setSettled(false); setRound(r => r + 1)
    }
    setK(from + 1)
  }
  // a move on the screen alone (opening a view) is done once what it opens is there
  useEffect(() => {
    if (freePlay || step.go !== 'move' || !step.until) return
    const sel = step.until
    const t = window.setInterval(() => { if (document.querySelector(sel)) advance() }, 200)
    return () => clearInterval(t)
  }, [k, freePlay]) // eslint-disable-line react-hooks/exhaustive-deps

  // each step is saved with the table as it begins
  useEffect(() => { saveProgress(def.game, { step: k, st: stRef.current }) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps

  // a watch step: the guide shows, then the other player moves (and answers their own choices) until it's yours
  const watchFrom = useRef<S | null>(null)
  useEffect(() => { watchFrom.current = step.go === 'watch' ? stRef.current : null }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (freePlay || step.go !== 'watch' || !settled) return
    const moved = st !== watchFrom.current
    const n = bot(st)
    if (n) {
      const t = window.setTimeout(() => setSt(n), moved ? 1100 : 2200)
      return () => clearTimeout(t)
    }
    if (moved && quiet && myMove(st)) advance()
  }, [st, k, settled, quiet, freePlay]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!freePlay) return
    const n = freeBot(st)
    if (!n) return
    const t = window.setTimeout(() => setSt(n), 1400)
    return () => clearTimeout(t)
  }, [st, freePlay]) // eslint-disable-line react-hooks/exhaustive-deps

  const nudge = useCallback(() => setNudges(n => n + 1), [])
  const apply = (next: S) => {
    if (freeRef.current) { setSt(next); return }
    const prev = stRef.current
    const now = def.steps[kRef.current]
    const tidy = !!def.passes?.(prev, next)
    if (!tidy && (now.go !== 'move' || (now.accept && !now.accept(prev, next)))) { nudge(); return }
    setSt(next)
    if (now.go !== 'move' || !now.done?.(next)) return
    advance()
    // one write that also made the next move (a screen that asks and answers at once: DC's Rise pay page) passes it too
    const then = def.steps[kRef.current]
    if (then?.passed?.(next) && kRef.current + 1 < def.steps.length) advance()
  }
  const restart = () => {
    clearProgress(def.game)
    const s = def.start()
    stRef.current = s
    setStRaw(s); setK(0); setFreePlay(false); setFresh(false); setSettled(false); setRound(r => r + 1)
  }
  const playOn = () => {
    saveProgress(def.game, { step: k, st: stRef.current, done: true })
    setFreePlay(true)
  }
  // Back only between steps that read the same table: nothing to undo
  const prev = def.steps[k - 1]
  const back = !freePlay && step.go === 'next' && prev?.go === 'next' && !step.table ? () => setK(kRef.current - 1) : null
  const showGuide = !freePlay && quiet && (step.go !== 'watch' || st === watchFrom.current)

  return {
    st, stRef, k, round, showGuide, freePlay, nudges, apply, back, restart, playOn, nudge,
    onSettled: setSettled,
    next: () => {
      if (kRef.current + 1 >= def.steps.length) { saveProgress(def.game, { step: kRef.current, st: stRef.current, done: true }); return }
      advance()
    },
  }
}
