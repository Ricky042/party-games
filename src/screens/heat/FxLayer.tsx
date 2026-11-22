// Heat: the replay of what just happened, on every phone. The engine leaves a short list of events on the room (`state.fx`: flips for
// Speed, moves, corners paid, spin outs); the director here plays them one after another: cars drive along the road (u/drive.ts),
// the cards a Stress or Boost flip turned over show in a reveal, a corner paid or a spin out is spelled out in numbers. Nothing here
// changes the game: the state is already final, the map just holds a car where it was until its drive has been shown.
// Tap anywhere on a reveal that is yours to skip it. docs/games/heat.md ("Animations")
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { HeatCard, HeatFx, HeatState } from '../../types/heat'
import { trackOf } from '../../utils/heat/heatRace'
import { finishDist } from '../../utils/heat/heatTrack'
import { fxCues } from '../../audio/derive/heatCues'
import { playFxCues } from './sound'
import { Flame } from './u/base'
import { FD, FL, FN, THEMES, chipOf, eyebrowOf, lacquerOf } from './u/theme'
import { CarIcon, HeatCardFace, colorOf } from './u/kit'
import { NO_FX, SPIN_MS, driveMs, fxSpeed, type DriveJob, type FxView } from './u/drive'
import './u/fx.css'

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export interface Active { fx: HeatFx; stage: number; mine: boolean }

const SKIP_SHOWN = 6
/** How long a flip reveal lasts (ms): the cards turned over on the way, the speed card, a hold long enough to read, and the exit. */
export const flipMs = (fx: HeatFx, mine: boolean) => 300 + Math.min(SKIP_SHOWN, Math.max(0, fx.cards.length - (fx.v[0] ? 1 : 0))) * 260 + 450 + (mine ? 1150 : 800) + 260
const spinStageMs = [1700, SPIN_MS, 1900]

/** The first positional event of each car still to play, as the spot the car is drawn at until its turn comes. */
function holdOf(q: HeatFx[], stage: number, lanes: Record<string, number>): Record<string, { dist: number; lane: number }> {
  const out: Record<string, { dist: number; lane: number }> = {}
  q.forEach((fx, i) => {
    if (out[fx.pid]) return
    if (fx.k === 'move') {
      // a move that ends in a spin out stops at the corner line
      out[fx.pid] = { dist: fx.v[0], lane: fx.v[2] }
    } else if (fx.k === 'spin' && !(i === 0 && stage >= 2)) {
      out[fx.pid] = { dist: fx.v[8], lane: lanes[fx.pid] ?? fx.v[6] }
    }
  })
  return out
}

/** The spin that closes this car's turn, when nothing of another car comes in between (so its move stops at the corner line). */
function spinAfter(q: HeatFx[], pid: string): HeatFx | null {
  for (let i = 1; i < q.length; i++) {
    if (q[i].pid !== pid) return null
    if (q[i].k === 'spin') return q[i]
    if (q[i].k === 'move') return null
  }
  return null
}

export function useFxDirector(st: HeatState, me: string): { view: FxView; active: Active | null; busy: boolean; advance: () => void } {
  const lastN = st.fx[st.fx.length - 1]?.n ?? 0
  const seen = useRef(lastN)
  const lanes = useRef<Record<string, number>>({})
  const [q, setQ] = useState<HeatFx[]>([])
  const [stage, setStage] = useState(0)
  const stateRef = useRef(st)
  stateRef.current = st

  useEffect(() => {
    if (lastN < seen.current) seen.current = lastN
    const fresh = stateRef.current.fx.filter((e) => e.n > seen.current)
    if (!fresh.length) return
    seen.current = lastN
    setQ((cur) => {
      const all = [...cur, ...fresh]
      // far behind (a phone that was in the background): play only the newest few
      return all.length > 14 ? all.slice(-8) : all
    })
  }, [lastN])

  const head = q[0] ?? null
  const mine = !!head && (head.pid === me)
  const next = useCallback(() => { setStage(0); setQ((cur) => cur.slice(1)) }, [])

  // the clock of the event at the head of the queue
  useEffect(() => {
    if (!head) return
    const fast = reducedMotion()
    let ms: number
    if (head.k === 'flip') ms = fast ? 1400 : flipMs(head, mine)
    else if (head.k === 'move') ms = fast ? 300 : driveMs(Math.abs(head.v[1] - head.v[0]))
    else if (head.k === 'corner') ms = mine ? 1700 : 1300
    else ms = spinStageMs[stage] ?? 1500
    const timer = window.setTimeout(() => {
      if (head.k === 'spin' && stage < 2) setStage(stage + 1)
      else next()
    }, ms / fxSpeed())
    return () => window.clearTimeout(timer)
  }, [head, stage, mine, next])

  // a move that ended: the lane it ended in is where a spin out that follows starts
  useEffect(() => { if (head?.k === 'move') lanes.current[head.pid] = head.v[3] }, [head])

  const view = useMemo<FxView>(() => {
    if (!head) return NO_FX
    const hold = holdOf(q, stage, lanes.current)
    let job: DriveJob | null = null
    const fast = reducedMotion()
    if (head.k === 'move') {
      const spin = spinAfter(q, head.pid)
      const to = spin ? spin.v[8] : head.v[1]
      const ms = fast ? 300 : driveMs(Math.abs(to - head.v[0]))
      job = { key: head.n * 10, pid: head.pid, kind: 'move', from: head.v[0], fromLane: head.v[2], to, toLane: spin ? head.v[3] : head.v[3], ms, slip: head.v[4] === 1, cam: Math.abs(to - head.v[0]) >= 3 && !fast }
    } else if (head.k === 'spin' && stage === 1) {
      job = { key: head.n * 10 + 1, pid: head.pid, kind: 'spin', from: head.v[8], fromLane: lanes.current[head.pid] ?? head.v[6], to: head.v[5], toLane: head.v[6], ms: spinStageMs[1], slip: false, cam: !fast }
    }
    return { job, hold, spinAt: head.k === 'spin' ? head.v[8] : undefined }
  }, [q, head, stage])

  // the replay's sounds on the picture's own beats (audio/derive/heatCues.ts), once per event and stage; skipping a reveal
  // or the next event cancels the ticks still to come. The drive's length is read through a ref so a spin out arriving in
  // the queue mid-drive does not restart them.
  const soundRef = useRef({ finishAt: 0, driveMs: 0 })
  soundRef.current = { finishAt: finishDist(trackOf(st)), driveMs: view.job?.ms ?? 0 }
  useEffect(() => {
    if (!head) return
    const { finishAt, driveMs: ms } = soundRef.current
    return playFxCues(fxCues(head, stage, mine, { finishAt, driveMs: ms, reduced: reducedMotion() }), fxSpeed())
  }, [head, stage, mine])

  const active = head ? { fx: head, stage, mine } : null
  return { view, active, busy: q.length > 0, advance: () => { if (!head) return; if (head.k === 'spin' && stage < 2) setStage(stage + 1); else next() } }
}

// ── the overlay ────────────────────────────────────────────────────────────────────────────────────────────────────

const speedCap = (n: number) => `+${n} speed`

function Faces({ cards, w, delay0 = 0, small = false }: { cards: HeatCard[]; w: number; delay0?: number; small?: boolean }) {
  return (
    <>
      {cards.slice(0, SKIP_SHOWN).map((c, i) => (
        <div key={i} className="fx-skip" style={{ ['--d' as string]: `${delay0 + i * 260}ms`, width: w, flex: 'none' } as React.CSSProperties}>
          <HeatCardFace kind={c} w={w} still dim />
          {!small && <div style={{ ...eyebrowOf(THEMES.usa, 7.5), textAlign: 'center', marginTop: 2, color: '#E9D9C0' }}>no speed</div>}
        </div>
      ))}
    </>
  )
}

export function FxOverlay({ state, me, active, advance }: { state: HeatState; me: string; active: Active | null; advance: () => void }) {
  if (!active) return null
  const { fx, stage, mine } = active
  const t = THEMES[state.settings.track]
  const who = state.players[fx.pid]
  if (!who) return null
  const tr = trackOf(state)
  const cname = (i: number) => tr.corners[i]?.name ?? 'the corner'
  const isMe = fx.pid === me
  const compact = typeof window !== 'undefined' && window.innerHeight < 720
  const name = isMe ? 'You' : who.name
  const nameChip = (
    <div style={{ ...chipOf(t), padding: '5px 12px', gap: 7, fontFamily: FL, fontWeight: 800, fontSize: 14, letterSpacing: 0.5 }}>
      <CarIcon color={colorOf(who.seatIndex)} size={18} /><span>{isMe ? 'You' : who.name}</span>
    </div>
  )
  const cap = (txt: string, big = false) => <div style={{ fontFamily: FD, fontWeight: 800, fontSize: big ? 26 : 17, letterSpacing: 1, textTransform: 'uppercase', color: '#FFF1D8', textShadow: '0 2px 6px rgba(0,0,0,.85)', textAlign: 'center', lineHeight: 1.1 }}>{txt}</div>
  // `dim` 'light' only tints the top where the words sit, so the road and the car stay readable (the spin out's last beat)
  const shell = (blocking: boolean, dim: boolean | 'light', children: React.ReactNode, top = '24%') => (
    <ThemeFrame blocking={blocking} onTap={advance}>
      {dim && <div className="fx-dim" style={{ position: 'absolute', inset: 0, background: dim === 'light' ? 'radial-gradient(95% 48% at 50% 22%, rgba(10,6,16,.84) 55%, rgba(10,6,16,0))' : 'radial-gradient(80% 55% at 50% 38%, rgba(10,6,16,.86), rgba(10,6,16,.6))' }} />}
      <div style={{ position: 'absolute', left: 12, right: 12, top: compact ? '9%' : top, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>{children}</div>
    </ThemeFrame>
  )

  if (fx.k === 'flip') {
    const found = fx.v[0] === 1
    const skipped = found ? fx.cards.slice(0, -1) : fx.cards
    const card = found ? fx.cards[fx.cards.length - 1] : null
    const sp = fx.v[1]
    const boost = fx.v[2] === 1
    const big = mine
    const cw = big ? (compact ? 70 : 96) : 46
    const sw = big ? (compact ? 34 : 48) : 26
    const d0 = Math.min(SKIP_SHOWN, skipped.length) * 260 + 200
    const total = flipMs(fx, mine)
    const label = boost ? 'Boost flipped' : who.played.includes('X') ? 'Stress flipped' : 'Flipped for speed'
    return shell(big, big, (
      <div className="fx-out" style={{ ['--t' as string]: `${total - 260}ms`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: big ? 12 : 6 }}>
        {nameChip}
        {cap(found ? `${label}: ${sp}` : 'Nothing left to flip', big)}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 6, minHeight: cw * 1.42 }}>
          <Faces cards={skipped} w={sw} small={!big} />
          {skipped.length > SKIP_SHOWN && <div style={{ ...eyebrowOf(t, 9), color: '#E9D9C0', alignSelf: 'center' }}>+{skipped.length - SKIP_SHOWN}</div>}
          {card && <div className="fx-turn" style={{ ['--d' as string]: `${d0}ms`, width: cw, marginLeft: skipped.length ? 6 : 0 } as React.CSSProperties}><HeatCardFace kind={card} w={cw} still /></div>}
        </div>
        {card && <div className="fx-pop" style={{ ['--d' as string]: `${d0 + 380}ms`, fontFamily: FN, fontWeight: 800, fontSize: big ? 34 : 20, color: '#FFE680', textShadow: '0 2px 8px rgba(0,0,0,.9)' } as React.CSSProperties}>{speedCap(sp)}</div>}
        {big && !compact && skipped.length > 0 && <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 12.5, color: '#E9D9C0', textShadow: '0 1px 4px rgba(0,0,0,.9)' }}>Flipped past {skipped.length} card{skipped.length === 1 ? '' : 's'} with no speedometer, to the discard pile</div>}
        {big && <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 11, color: '#BFB29A' }}>Tap to skip</div>}
      </div>
    ), big ? '22%' : '19%')
  }

  if (fx.k === 'corner') {
    const [ci, speed, limit, paid, left] = fx.v
    return (
      <ThemeFrame blocking={false} onTap={advance}>
        <div className="fx-banner" style={{ position: 'absolute', left: 12, right: 12, top: '19%', display: 'flex', justifyContent: 'center' }}>
          <div style={{ ...lacquerOf(t), borderRadius: 16, padding: '9px 14px', display: 'flex', alignItems: 'center', gap: 10, maxWidth: '100%' }}>
            <CarIcon color={colorOf(who.seatIndex)} size={20} />
            <div style={{ minWidth: 0 }}>
              <div style={{ ...eyebrowOf(t, 8.5), color: t.eyebrow }}>{name} · {cname(ci)}</div>
              <div style={{ fontFamily: FL, fontWeight: 800, fontSize: 14, color: '#FFF6E2', lineHeight: 1.2 }}>Speed {speed}, limit {limit}: paid {paid} Heat</div>
            </div>
            <div style={{ position: 'relative', display: 'flex', gap: 2, flex: 'none', minWidth: 24 }}>
              {Array.from({ length: Math.min(6, paid) }, (_, i) => <span key={i} className="fx-flick" style={{ ['--d' as string]: `${300 + i * 160}ms` } as React.CSSProperties}><Flame size={17} still /></span>)}
              <span style={{ ...eyebrowOf(t, 8.5), color: t.eyebrow, alignSelf: 'center', marginLeft: 3 }}>{left} left</span>
            </div>
          </div>
        </div>
      </ThemeFrame>
    )
  }

  if (fx.k === 'spin') {
    const [ci, speed, limit, need, had, , , stress] = fx.v
    const heatPips = (n: number, drain: boolean) => <div style={{ display: 'flex', gap: 3, justifyContent: 'center', minHeight: 26 }}>{Array.from({ length: Math.min(8, Math.max(n, 0)) }, (_, i) => <span key={i} className={drain ? 'fx-drain' : undefined} style={{ ['--d' as string]: `${500 + i * 140}ms` } as React.CSSProperties}><Flame size={20} still /></span>)}</div>
    if (stage === 0) {
      return shell(mine, mine, (
        <>
          {nameChip}
          {cap(`${cname(ci)} · limit ${limit}`, true)}
          <div style={{ fontFamily: FN, fontWeight: 800, fontSize: 40, color: '#FFE680', textShadow: '0 2px 8px rgba(0,0,0,.9)' }}>Speed {speed} <span style={{ color: '#FF8A6A' }}>vs</span> {limit}</div>
          {cap(`Pay ${need} Heat, ${isMe ? 'you' : 'they'} only ${isMe ? 'have' : 'have'} ${had}`)}
          {heatPips(had, true)}
          {mine && <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 11, color: '#BFB29A' }}>Tap to continue</div>}
        </>
      ))
    }
    if (stage === 1) {
      return (
        <ThemeFrame blocking={mine} onTap={advance}>
          <div className="au-shake" style={{ position: 'absolute', left: 0, right: 0, top: '20%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
            <div className="ao-stamp" style={{ ['--r' as string]: '-9deg', border: `5px solid ${t.hot}`, borderRadius: 14, padding: '6px 20px 4px', background: 'rgba(255,246,226,.94)', color: t.hot, fontFamily: FD, fontWeight: 800, fontSize: 46, letterSpacing: 4, textShadow: '0 1px 0 rgba(255,255,255,.7)', boxShadow: `0 0 0 2px ${t.hot}, 0 10px 24px rgba(0,0,0,.55)`, outline: `2px dashed ${t.hot}`, outlineOffset: -11 } as React.CSSProperties}>SPIN OUT</div>
            {nameChip}
          </div>
        </ThemeFrame>
      )
    }
    // the last beat is a small panel at the top, with no dim: the road and the car stay readable while it shows what the spin cost
    return (
      <ThemeFrame blocking={mine} onTap={advance}>
        <div className="fx-banner-in" style={{ ...chipOf(t), position: 'absolute', left: 12, right: 12, top: compact ? '11%' : '13%', borderRadius: 18, padding: '10px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, boxShadow: '0 10px 24px rgba(3,10,24,.6), inset 0 1.5px 0 rgba(255,255,255,.2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{nameChip}<span style={{ fontFamily: FD, fontWeight: 800, fontSize: 15, letterSpacing: 1, textTransform: 'uppercase', color: '#FFF1D8' }}>Back before the corner</span></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontFamily: FN, fontWeight: 800, fontSize: 26, color: '#FFE680' }}>Gear 1</span>
            <div style={{ display: 'flex', gap: 5 }}>{Array.from({ length: stress }, (_, i) => <div key={i} className="fx-turn" style={{ ['--d' as string]: `${200 + i * 200}ms` } as React.CSSProperties}><HeatCardFace kind="X" w={compact ? 30 : 36} still /></div>)}</div>
            <span style={{ fontFamily: FL, fontWeight: 800, fontSize: 13, color: '#FFF1D8', lineHeight: 1.2 }}>{stress} Stress card{stress === 1 ? '' : 's'}<br />into the hand</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>{heatPips(had, true)}<span style={{ fontFamily: FL, fontWeight: 700, fontSize: 12.5, color: '#E9D9C0' }}>Heat paid: all {had} gone</span></div>
          {mine && <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 11, color: '#BFB29A' }}>Tap to continue</div>}
        </div>
      </ThemeFrame>
    )
  }
  return null
}

/** The theme's classes around an overlay: it only takes taps when `blocking` (a reveal that is the viewer's own). */
function ThemeFrame({ blocking, onTap, children }: { blocking: boolean; onTap: () => void; children: React.ReactNode }) {
  return (
    <div className="ao au fx-frame" onClick={blocking ? onTap : undefined} style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: blocking ? 'auto' : 'none', zIndex: 40 }}>
      {children}
    </div>
  )
}
