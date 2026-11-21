// The cinematics: one for each Wonder built, one for each game moment (the Age beginning, a pair, a token, the coins
// lost at the front, the eighth Wonder lost, and the four endings). They are the mockup's own scenes, drawn by the
// generated gen/cinema.js (tools/duel-nile/cinema.mjs) at the phone's size and loaded only when one first plays.
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import '../../../design/duel-nile.css'
import { useBox } from '../Scene'
import { WONDER_KEY } from './ids'
import type { ProgressToken, Science } from '../../../types/duel'
import { SCIENCE } from '../art'
import { TOK } from './gen/kit.js'
import { cue as playCue } from '../../../audio/useSound'
import { cinemaCue } from '../../../audio/derive/duelShow'
import { fadeScene } from '../../../audio/engine'

export type CinemaKey = 'age1' | 'age2' | 'age3' | 'warW' | 'warL' | 'sciW' | 'sciL' | 'civW' | 'civL' | 'pair' | 'token' | 'again' | 'coins2' | 'coins5' | 'eighth' | `wonder:${string}`

export const CINEMA_MS = 7000
/** the exit fade (the CSS .cin-out lasts .45 s, .24 s when fast); onDone follows it */
export const CINEMA_EXIT_MS = 460, CINEMA_EXIT_FAST_MS = 250
// rooms whose play this phone watched: the ending's cinematic plays only for them, never on a reload
const watched = new Set<string>()
export const markWatched = (room: string) => { watched.add(room) }
export const wasWatched = (room: string) => watched.has(room)
type Mod = typeof import('./gen/cinema.js')
let mod: Mod | null = null
let loading: Promise<Mod> | null = null
/** Starts loading the scenes (the draft does, so the first one is ready when it is wanted). */
export function loadCinema(): Promise<Mod> { return (loading ??= import('./gen/cinema.js').then(m => (mod = m))) }

/** What the scene says, with the mockup's stand-in names and scores swapped for the game's. */
export interface CinemaText { you: string; them: string; winner?: number; loser?: number
  /** a tied game: both finished on this many points. The civilian scene says so instead of naming a winner. */
  draw?: number
  /** the coins lost at the front (coins2, coins5): whether you lost them, and the loser's coins after. The mockup's scene always has Cassius (them) lose, with the front at +. */
  coinLoss?: { you: boolean; to: number } }

export function sceneHtml(key: CinemaKey, m: Mod, w: number, h: number, t: CinemaText, prefix: string, pick?: Pick<PairPick, 'tokens' | 'symbol'>): string {
  m.seed(prefix)
  if (key === 'pair') {
    // the pair scene draws the game's tokens (or none), under its own symbol
    m.S.tokens = (pick?.tokens ?? []).map(x => ({ id: x.id, n: TOK[x.id]?.[0] ?? x.name, d: x.short, o: null }))
    m.S.pairNone = !pick?.tokens.length
    m.S.pairSym = pick ? MARK[pick.symbol] ?? pick.symbol : 'quill'
  }
  const fn = key.startsWith('wonder:') ? m.WONDER_CIN[WONDER_KEY[key.slice(7)] ?? 'pyramids'] : m.MOMENT_CIN[key]
  let html = fn ? fn(w, h) : ''
  html = html.replace(/<rect[^>]*height="-[\d.]+"[^>]*\/>/g, '') // the pair's aurora bars dip below zero in places
  if (t.draw != null) html = html.replace('Civilian victory', 'A draw').replace('Amara wins 74 to 68 on victory points', `${t.you} and ${t.them} both finish on ${t.draw}`)
  const cl = t.coinLoss
  if (cl && (key === 'coins2' || key === 'coins5')) {
    const n = key === 'coins2' ? 2 : 5, front = key === 'coins2' ? 3 : 6
    html = html.replace(`Cassius loses ${n} coins`, `${cl.you ? 'Amara' : 'Cassius'} loses ${n} coins`)
      .replace(`front at +${front}`, `front at ${cl.you ? '−' : '+'}${front}`)
      .replace(`7 → ${7 - n} coins`, `${cl.to + n} → ${cl.to} coins`)
  }
  if (key === 'pair') {
    const sym = pick ? SCIENCE[pick.symbol].name : 'symbol'
    html = html.replace('Two Quills matched', `Two ${sym}s matched`)
    if (!pick?.tokens.length) html = html.replace('Choose a token', 'A matching pair').replace('take one progress token', 'no progress token is left to take')
  }
  html = html.split('Amara').join(t.you).split('Cassius').join(t.them)
  if (t.winner != null && t.loser != null) html = html.split('74 to 68').join(`${t.winner} to ${t.loser}`)
  return html
}

/** The science pair as the progress-token pick screen: the scene plays, then settles into the choice (the game's own tokens, tappable). */
export interface PairPick {
  /** the tokens on offer (the game's three or five); none: the pair gave nothing (the scene is told, not asked) */
  tokens: ProgressToken[]
  symbol: Science
  picked?: string
  onPick?: (id: string) => void
  onTake?: () => void
  /** the other player is choosing: their name (no Take button) */
  watching?: string
  /** the token they took: ringed */
  chosen?: string
  /** the choice is made: the scene fades out */
  closing?: boolean
}
/** the mockup's name for a symbol's glyph */
const MARK: Partial<Record<Science, string>> = { astrolabe: 'compass', plumb: 'trowel', law: 'scales' }
const tokenText = (t: ProgressToken) => { const e = t.effects.find(x => x.kind === 'text'); return e && e.kind === 'text' ? e.text : t.short }
/** where the scene puts token i of n (its own formula, patched in tools/duel-nile/cinema.mjs) */
export const pairSpot = (w: number, h: number, n: number, i: number): [number, number] => {
  if (n > 4) {
    const a = Math.ceil(n / 2), top = i < a, k = top ? i : i - a, m = top ? a : n - a
    return [w / 2 + (k - (m - 1) / 2) * Math.min(100, (w - 90) / Math.max(1, a - 1)), h * 0.43 - 22 + (top ? 0 : 104)]
  }
  const k = i - (n - 1) / 2
  return [w / 2 + k * Math.min(92, (w - 100) / Math.max(1, n - 1)), h * 0.43 + Math.abs(k) * 16 - (i % 2) * 8]
}

/** Plays over the whole screen, then calls `onDone` (after CINEMA_MS, or on a tap). */
export function Cinema({ cinema, text, onDone, onLeave, enter = 'fade', pick }: { cinema: CinemaKey; text: CinemaText; onDone: () => void; /** called when the exit fade starts (onDone follows when it has ended), so what is beneath can start coming in under it */ onLeave?: () => void; /** accepted and ignored: the cinema is always fixed to the screen */ fixed?: boolean; enter?: 'fade' | 'flash'; /** the pair scene as the progress-token pick (it waits for the choice: no timer, no Skip) */ pick?: PairPick }) {
  const [ref, { w, h }] = useBox<HTMLDivElement>()
  const [m, setM] = useState<Mod | null>(mod)
  const id = 'c' + useId().replace(/[^A-Za-z0-9]/g, '')
  useEffect(() => { if (!m) { let live = true; loadCinema().then(x => live && setM(x)); return () => { live = false } } }, [m])
  // the scene's own sting, once as it starts (the pair scene as a token pick has it too)
  useEffect(() => { playCue('duel', cinemaCue(cinema)) }, [cinema])
  const done = useRef(onDone)
  done.current = onDone
  const leaveCb = useRef(onLeave)
  leaveCb.current = onLeave
  const [exit, setExit] = useState<'slow' | 'fast' | null>(null)
  const leaving = useRef(false)
  const exitTimer = useRef(0)
  const finished = useRef(false)
  // the end (the timer, or Skip) fades the scene out over the screen beneath, which stays mounted; onDone follows the fade
  const finish = useCallback(() => { window.clearTimeout(exitTimer.current); if (!finished.current) { finished.current = true; done.current() } }, [])
  const leave = useCallback((fast: boolean) => {
    if (leaving.current) return
    leaving.current = true
    setExit(fast ? 'fast' : 'slow')
    fadeScene(fast ? 0.25 : 0.45)
    leaveCb.current?.()
    // onDone follows the exit animation's real end (onAnimationEnd below); this is only the net, well after it should have ended
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !!ref.current?.closest('.pg-7w-skip')
    exitTimer.current = window.setTimeout(finish, still ? 120 : (fast ? CINEMA_EXIT_FAST_MS : CINEMA_EXIT_MS) + 500)
  }, [ref, finish])
  useEffect(() => () => window.clearTimeout(exitTimer.current), [])
  const picking = !!pick && !!pick.tokens.length
  useEffect(() => {
    if (picking) return
    const t = window.setTimeout(() => leave(false), CINEMA_MS)
    return () => window.clearTimeout(t)
  }, [cinema, leave, picking])
  const closing = !!pick?.closing
  // (a beat's wait, so the render between a choice and the screen noticing it never starts the fade)
  useEffect(() => {
    if (!closing) return
    const t = window.setTimeout(() => leave(false), 120)
    return () => window.clearTimeout(t)
  }, [closing, leave])
  // the scene's tokens come in by about 2 s: the buttons over them and the panel wake with them
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!picking) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const t = window.setTimeout(() => setReady(true), still ? 100 : 2100)
    return () => window.clearTimeout(t)
  }, [picking])
  const { you, them, winner, loser, draw, coinLoss } = text
  const cly = coinLoss?.you, clt = coinLoss?.to
  const pickKey = pick ? pick.tokens.map(x => x.id).join() : ''
  const html = useMemo(() => (m && w && h ? sceneHtml(cinema, m, w, h, { you, them, winner, loser, draw, ...(cly != null && clt != null ? { coinLoss: { you: cly, to: clt } } : {}) }, id, pick ? { tokens: pick.tokens, symbol: pick.symbol } : undefined) : ''), [m, w, h, cinema, id, you, them, winner, loser, draw, cly, clt, pickKey, pick?.symbol]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} onAnimationEnd={e => { if (e.target === e.currentTarget && e.animationName.endsWith('cinout')) finish() }} className={`w7n${exit ? ' cin-out' + (exit === 'fast' ? ' fast' : '') : enter ? ' cin-' + enter : ''}`} style={{ zIndex: 60, position: 'fixed', left: 0, right: 0, top: 'var(--pg-solo-top, 0px)', height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))' }}>
      <div className={`cinema${picking ? ' pickmode' : ''}`}>
        <div className="phone cphone play" key={cinema}>
          <div className="bg" />
          <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        {pick && picking && w > 0 && <PairLayer pick={pick} w={w} h={h} ready={ready} />}
        {enter === 'flash' && <div className="cinflash" aria-hidden="true" />}
        <button type="button" data-sfx="skip" className="skip go alt" onClick={() => leave(true)}>Skip ›</button>
      </div>
    </div>
  )
}

/** The tokens' buttons over the scene, and the panel at its foot: what the chosen token is, and Take (or who is choosing). */
function PairLayer({ pick, w, h, ready }: { pick: PairPick; w: number; h: number; ready: boolean }) {
  const { tokens, picked, chosen, watching, onPick, onTake } = pick
  const sel = tokens.find(x => x.id === (chosen ?? picked))
  const live = !watching && !chosen && !pick.closing
  return (
    <>
      <div className="pairlay">
        {ready && tokens.map((x, i) => {
          const [px, py] = pairSpot(w, h, tokens.length, i)
          const on = (chosen ?? picked) === x.id
          return (
            <button type="button" key={x.id} data-sfx={on ? 'unselect' : 'pairChoose'} disabled={!live} aria-pressed={on} aria-label={`${x.name}: ${tokenText(x)}`} onClick={() => onPick?.(x.id)}
              className={`pairtk${on ? ' sel' : ''}${chosen === x.id ? ' chosen' : ''}${(chosen ?? picked) && !on ? ' dim' : ''}`}
              style={{ left: px, top: py + 2, animationDelay: `${i * 0.08}s` }}><span className="rg" /></button>
          )
        })}
      </div>
      {ready && (
        <div className="pairpanel" aria-live="polite">
          <i>{chosen ? `${watching ?? 'They'} took` : watching ? `${watching} is choosing` : 'Science pair · your choice'}</i>
          <b>{sel ? sel.name : watching ? `${watching} is choosing…` : 'Choose a token'}</b>
          <p>{sel ? tokenText(sel) : watching ? 'A matching pair earns a progress token.' : 'Tap one of the tokens to read it.'}</p>
          {watching
            ? <button type="button" className="go off" disabled>{chosen ? `${sel?.name ?? 'Token'} taken` : `${watching} is choosing…`}</button>
            : <button type="button" data-sfx="confirm" className={`go${sel && !pick.closing ? '' : ' off'}`} disabled={!sel || !!pick.closing} onClick={onTake}>{sel ? `Take ${sel.name}` : 'Tap a token'}</button>}
        </div>
      )}
    </>
  )
}
