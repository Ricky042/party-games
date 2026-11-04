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
  const [k, setK] = useState(init.step)
  const [st, setStRaw] = useState<S>(init.st)
  const [round, setRound] = useState(0)
  const [freePlay, setFreePlay] = useState(false)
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
  const quiet = settled && !fresh
  const step = def.steps[Math.min(k, def.steps.length - 1)]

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
    if (moved && quiet && myMove(st)) setK(x => x + 1)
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
    if (freePlay) { setSt(next); return }
    const prev = stRef.current
    if (step.go !== 'move' || (step.accept && !step.accept(prev, next))) { nudge(); return }
    setSt(next)
    if (step.done?.(next)) setK(x => x + 1)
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
  const back = !freePlay && step.go === 'next' && prev?.go === 'next' ? () => setK(x => x - 1) : null
  const showGuide = !freePlay && quiet && (step.go !== 'watch' || st === watchFrom.current)

  return {
    st, stRef, k, round, showGuide, freePlay, nudges, apply, back, restart, playOn, nudge,
    onSettled: setSettled,
    next: () => {
      if (k + 1 >= def.steps.length) { saveProgress(def.game, { step: k, st: stRef.current, done: true }); return }
      setK(x => x + 1)
    },
  }
}
