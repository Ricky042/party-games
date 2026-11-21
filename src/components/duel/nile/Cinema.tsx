// The cinematics: one for each Wonder built, one for each game moment (the Age beginning, a pair, a token, the coins
// lost at the front, the eighth Wonder lost, and the four endings). They are the mockup's own scenes, drawn by the
// generated gen/cinema.js (tools/duel-nile/cinema.mjs) at the phone's size and loaded only when one first plays.
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import '../../../design/duel-nile.css'
import { useBox } from '../Scene'
import { WONDER_KEY } from './ids'

export type CinemaKey = 'age1' | 'age2' | 'age3' | 'warW' | 'warL' | 'sciW' | 'sciL' | 'civW' | 'civL' | 'pair' | 'token' | 'again' | 'coins2' | 'coins5' | 'eighth' | `wonder:${string}`

export const CINEMA_MS = 7000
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

export function sceneHtml(key: CinemaKey, m: Mod, w: number, h: number, t: CinemaText, prefix: string): string {
  m.seed(prefix)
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
  html = html.split('Amara').join(t.you).split('Cassius').join(t.them)
  if (t.winner != null && t.loser != null) html = html.split('74 to 68').join(`${t.winner} to ${t.loser}`)
  return html
}

/** Plays over the whole screen, then calls `onDone` (after CINEMA_MS, or on a tap). */
export function Cinema({ cinema, text, onDone, enter }: { cinema: CinemaKey; text: CinemaText; onDone: () => void; /** accepted and ignored: the cinema is always fixed to the screen */ fixed?: boolean; enter?: 'fade' | 'flash' }) {
  const [ref, { w, h }] = useBox<HTMLDivElement>()
  const [m, setM] = useState<Mod | null>(mod)
  const id = 'c' + useId().replace(/[^A-Za-z0-9]/g, '')
  useEffect(() => { if (!m) { let live = true; loadCinema().then(x => live && setM(x)); return () => { live = false } } }, [m])
  const done = useRef(onDone)
  done.current = onDone
  useEffect(() => {
    const t = window.setTimeout(() => done.current(), CINEMA_MS)
    return () => window.clearTimeout(t)
  }, [cinema])
  const { you, them, winner, loser, draw, coinLoss } = text
  const cly = coinLoss?.you, clt = coinLoss?.to
  const html = useMemo(() => (m && w && h ? sceneHtml(cinema, m, w, h, { you, them, winner, loser, draw, ...(cly != null && clt != null ? { coinLoss: { you: cly, to: clt } } : {}) }, id) : ''), [m, w, h, cinema, id, you, them, winner, loser, draw, cly, clt])
  return (
    <div ref={ref} className={`w7n${enter ? ' cin-' + enter : ''}`} style={{ zIndex: 60, position: 'fixed', left: 0, right: 0, top: 'var(--pg-solo-top, 0px)', height: 'calc(var(--pg-app-h, 100dvh) - var(--pg-solo-top, 0px))' }}>
      <div className="cinema">
        <div className="phone cphone play" key={cinema}>
          <div className="bg" />
          <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} />
        </div>
        {enter === 'flash' && <div className="cinflash" aria-hidden="true" />}
        <button type="button" className="skip go alt" onClick={onDone}>Skip ›</button>
      </div>
    </div>
  )
}
