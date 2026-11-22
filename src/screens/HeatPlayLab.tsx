// Heat play lab at /#/heat-play: the REAL lobby and race screens on a room held in this page (no Firebase), so a whole race
// can be played in a browser. ?bots=N (default 3) ?humans=N (extra driver seats you switch between, default 0) ?track=usa|gb
// ?level=easy|medium|hard ?start=1 (skip the lobby) ?eng=<n>&gear=<1-4> ?wtok=<0-5> ?tournament=1 ?weather=1 ?road=1 ?garage=quick|draft&pool=regular|advanced|all ?scene=pick|direct|accel|salvage|refresh|calm|limits|slip ?me=<seat id> ?replay=drive|slip|flip|flip4|boost|corner|spin|spin2 (plays that animation on car `who`, default me, a second after load and every 9 s; the real animations of a race, from made-up events). Dev only; not linked from the app.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { useGame } from '../hooks/useGame'
import type { HeatBotLevel, HeatCard, HeatFx, HeatState } from '../types/heat'
import { addBot, applyHeatMove, beginResolve, buildHeatPlayer, buildInitialHeatState, setModules, setTrack, startRace, submitPlan } from '../utils/heat/heatLogic'
import { trackOf } from '../utils/heat/heatRace'
import { HeatGameScreen } from './HeatGameScreen'
import { HeatRoomAudio } from './heat/HeatAudio'
import { HeatLobbyScreen } from './HeatLobbyScreen'

type GameHook = ReturnType<typeof useGame>

/** The events of a made-up turn for ?replay=, put on the room as the engine would (the state is already final: the car stands where the turn ends). */
function replay(st: HeatState, kind: string, pid: string): HeatState {
  const t = trackOf(st)
  const c = t.corners[0]
  const n0 = st.fx[st.fx.length - 1]?.n ?? 0
  const p = st.players[pid]
  const list: Omit<HeatFx, 'n'>[] = []
  let to = p.dist
  let lane = p.lane
  const mv = (from: number, end: number, slip = 0) => list.push({ pid, k: 'move', cards: [], v: [from, end, 0, 0, slip] })
  if (kind === 'drive') { mv(2, 11); to = 11 }
  else if (kind === 'slip') { mv(6, 8, 1); to = 8 }
  else if (kind === 'short') { mv(4, 6); to = 6 }
  else if (kind === 'long') { mv(2, 16); to = 16 }
  else if (kind === 'thru') { mv(c.at - 5, c.at + 4); list.push({ pid, k: 'corner', cards: [], v: [0, c.limit + 2, c.limit, 2, 3] }); to = c.at + 4 }
  else if (kind === 'lap') { to = t.spaces + 3 }
  else if (kind === 'flip') list.push({ pid, k: 'flip', cards: ['u0', 'H', 's3'], v: [1, 3, 0] })
  else if (kind === 'flip4') list.push({ pid, k: 'flip', cards: ['u0', 'u5', 'H', 'X', 'H', 'u0', 's4'], v: [1, 4, 0] })
  else if (kind === 'boost') list.push({ pid, k: 'flip', cards: ['s2'], v: [1, 2, 1] })
  else if (kind === 'corner') list.push({ pid, k: 'corner', cards: [], v: [0, c.limit + 2, c.limit, 2, 4] })
  else if (kind === 'spin' || kind === 'spin2') {
    const land = c.at - 1
    mv(c.at - 9, c.at + 2)
    list.push({ pid, k: 'spin', cards: [], v: [0, c.limit + 2, c.limit, 2, kind === 'spin' ? 2 : 1, land, 0, 2, c.at, c.at + 2] })
    to = land; lane = 0
  }
  return { ...st, players: { ...st.players, [pid]: { ...p, dist: to, lane } }, fx: [...st.fx, ...list.map((e, i) => ({ ...e, n: n0 + 1 + i }))].slice(-14) }
}

function podium(st: HeatState): HeatState {
  const ids = st.seatOrder
  const players = Object.fromEntries(ids.map((id, i) => [id, { ...st.players[id], rank: i + 1 }]))
  return { ...st, phase: 'ended', players, podium: ids }
}

/** ?scene=pick|direct|accel|salvage|refresh|calm|limits|slip puts the car 'me' in a state that shows that upgrade's screen (a constructed room, Garage quick). */
const SCENES: Record<string, { hand: HeatCard[]; gear: 1 | 2 | 3 | 4; play: HeatCard[]; discard?: HeatCard[]; to?: 'plan' | 'discard'; engine?: number }> = {
  pick: { hand: ['g7', 'g8', 's1', 's2', 's3', 's4', 's1'], gear: 2, play: ['g7', 'g8'] },
  direct: { hand: ['g25', 'g27', 's1', 's2', 's3', 's1', 's2'], gear: 1, play: ['s1'], engine: 4 },
  accel: { hand: ['g47', 's1', 's2', 's3', 's1', 's2', 's3'], gear: 1, play: ['g47'] },
  salvage: { hand: ['g22', 's1', 's2', 's3', 's1', 's2', 's3'], gear: 1, play: ['g22'], discard: ['s4', 'H', 's3', 's4'] },
  refresh: { hand: ['g34', 's1', 's2', 's3', 's1', 's2', 's3'], gear: 1, play: ['g34'], to: 'discard' },
  calm: { hand: ['g4', 'X', 'X', 's1', 's2', 's3', 's1'], gear: 1, play: ['g4'] },
  limits: { hand: ['g36', 'g37', 'g39', 's1', 's2', 's3', 's1'], gear: 2, play: [], to: 'plan' },
  slip: { hand: ['g14', 'g15', 's1', 's2', 's3', 's1', 's2'], gear: 2, play: ['g14', 'g15'] },
}
function scene(st: HeatState, name: string): HeatState {
  const c = SCENES[name]
  if (!c || st.phase !== 'plan') return st
  const next: HeatState = JSON.parse(JSON.stringify(st))
  next.seatOrder.forEach((id, i) => {
    const pl = next.players[id]
    if (id === 'me') Object.assign(pl, { dist: 22, lane: 0, gear: c.gear, hand: c.hand, deck: ['s2', 's3', 's4', 's1', 's2', 's3', 's4', 's1'], discard: c.discard ?? [], upgrades: c.hand.filter((x) => x.startsWith('g')), engine: c.engine ?? 5 })
    else Object.assign(pl, { dist: 22 - 3 * i, lane: i % 2 })
  })
  if (c.to === 'plan') return next
  let cur: HeatState | null = next
  for (const id of next.seatOrder) {
    const pl = cur!.players[id]
    cur = submitPlan(cur!, id, id === 'me' ? c.gear : pl.gear, id === 'me' ? c.play : pl.hand.filter((x) => x !== 'H').slice(0, pl.gear))
  }
  cur = cur && beginResolve(cur, () => 0.3)
  if (cur && c.to === 'discard') cur = applyHeatMove(cur, { t: 'endReact', pid: 'me' }) ?? cur
  return cur ?? st
}

function initial(q: URLSearchParams): HeatState {
  let s = buildInitialHeatState(q.get('code') ?? 'LAB123', 'me', 'Eric')
  if (q.get('track') === 'gb') s = setTrack(s, 'gb') ?? s
  for (let i = 0; i < +(q.get('humans') ?? 0); i++) {
    const id = `h${i + 1}`
    s = { ...s, players: { ...s.players, [id]: buildHeatPlayer(id, `Driver ${i + 2}`, false, s.seatOrder.length) }, seatOrder: [...s.seatOrder, id] }
  }
  const level = (q.get('level') as HeatBotLevel) || 'medium'
  for (let i = 0; i < +(q.get('bots') ?? 3); i++) s = addBot(s, level) ?? s
  if (q.get('tournament') === '1') s = setModules(s, { ...s.settings.modules, tournament: true }) ?? s
  if (q.get('weather') === '1' || q.get('road') === '1') s = setModules(s, { weather: q.get('weather') === '1', road: q.get('road') === '1' }) ?? s
  if (q.get('garage') === 'quick' || q.get('garage') === 'draft') s = setModules(s, { garage: q.get('garage') as 'quick' | 'draft', pool: (q.get('pool') as 'regular' | 'advanced' | 'all') || 'all' }) ?? s
  if (q.get('nolights') === '1') { try { sessionStorage.setItem(`heat_lights_${s.roomCode}`, 'seen') } catch { /* private window */ } }
  else if (q.get('lights') === '1') { try { sessionStorage.removeItem(`heat_lights_${s.roomCode}`) } catch { /* private window */ } }
  if (q.get('start') === '1' || q.get('scene')) s = startRace(s) ?? s
  if (q.get('eng') !== null && s.players.me) s = { ...s, players: { ...s.players, me: { ...s.players.me, engine: +q.get('eng')!, gear: (+(q.get('gear') ?? 1) as 1 | 2 | 3 | 4) } } } // my engine and gear (Tournament fallback warning)
  const wtok = q.get('wtok') // force the weather token (0-5); with road on every corner carries the Weather road token
  if (wtok !== null && s.race) s = { ...s, race: { ...s.race, weather: +wtok, road: s.race.road.map(() => 5) } }
  if (q.get('scene') === 'podium') s = podium(s)
  else if (q.get('scene')) s = scene(s, q.get('scene')!)
  return s
}

export default function HeatPlayLab() {
  const q = useMemo(() => new URLSearchParams(window.location.hash.split('?')[1] ?? ''), [])
  const [st, setSt] = useState(() => initial(q))
  const ref = useRef(st)
  ref.current = st
  const [me, setMe] = useState(q.get('me') ?? 'me')
  const kind = q.get('replay')
  useEffect(() => {
    if (!kind) return
    const go = () => setSt((cur) => { const n = replay(cur, kind, q.get('who') ?? 'me'); ref.current = n; return n })
    const a = window.setTimeout(go, 1200)
    const b = window.setInterval(go, 9000)
    return () => { window.clearTimeout(a); window.clearInterval(b) }
  }, [kind, q])
  // ?act= scripted taps for the motion lab: tap (hand cards), gear, lock, bots (add and remove), track (switch)
  const act = q.get('act')
  useEffect(() => {
    if (!act) return
    const click = (sel: string, i = 0, re?: RegExp) => { const els = [...document.querySelectorAll<HTMLElement>(sel)].filter((e) => !re || re.test(e.textContent ?? '')); els[i % Math.max(1, els.length)]?.click() }
    let n = 0
    const go = () => {
      n++
      if (act === 'tap') click('button[aria-label^="card"], button[aria-label^="upgrade"]', (n * 3) % 7)
      else if (act === 'gear') click(`button[aria-label="Gear ${[2, 3, 2, 1][n % 4]}"]`)
      else if (act === 'lock') click('button', 0, n % 2 ? /Lock in|Pick|Stalled/ : /Locked in/)
      else if (act === 'bots') { if (n % 2) click('button', 0, /Add a bot/); else click('button[aria-label="Remove bot"]') }
      else if (act === 'track') click('button', n % 2, /Maple|Ginkgo/)
    }
    const a = window.setTimeout(go, 1600)
    const b = window.setInterval(go, 1800)
    return () => { window.clearTimeout(a); window.clearInterval(b) }
  }, [act])
  // ?speed=0.5 slow motion (CSS, Web Animations and the replay clock) and ?fps=1 a frame-time readout
  const speed = +(q.get('speed') ?? 1) || 1
  useEffect(() => {
    (window as unknown as { __heatSpeed?: number }).__heatSpeed = speed
    if (speed === 1) return
    const t = window.setInterval(() => { for (const a of document.getAnimations()) if (a.playbackRate !== speed) a.updatePlaybackRate(speed) }, 50)
    return () => window.clearInterval(t)
  }, [speed])
  const away = useRef(new Set<string>((q.get('away') ?? '').split(',').filter(Boolean)))
  const heatMove = useCallback(async (fn: (s: HeatState) => HeatState | null) => {
    const n = fn(ref.current)
    if (!n) return false
    ref.current = n
    setSt(n)
    return true
  }, [])
  const view: HeatState = { ...st, players: Object.fromEntries(Object.entries(st.players).map(([id, p]) => [id, away.current.has(id) ? { ...p, connected: false } : p])) }
  const game = {
    heatGameState: view, myPlayerId: me, heatAmHost: me === 'me', isSoloMode: st.seatOrder.some((id) => id.startsWith('h')), heatMove,
    closeRoom: async () => { window.location.hash = '#/heat-play' }, leaveGame: async () => { window.location.hash = '#/heat-play' },
  } as unknown as GameHook
  const humans = st.seatOrder.filter((id) => !st.players[id].bot)
  return (
    <div style={{ width: '100%', height: '100vh', background: '#111' }}>
      {q.get('fps') === '1' && <FpsMeter />}
      {humans.length > 1 && (
        <div style={{ position: 'fixed', right: 4, top: 120, zIndex: 99, display: 'flex', flexDirection: 'column', gap: 4 }}>
          {humans.map((id) => <button key={id} onClick={() => setMe(id)} style={{ opacity: me === id ? 1 : 0.5, fontSize: 11 }}>{id}</button>)}
        </div>
      )}
      <div style={{ ['--pg-app-h' as string]: '100vh', height: '100vh', ...(q.get('notch') === '1' ? { ['--pg-safe-top' as string]: '59px', ['--pg-safe-bottom' as string]: '34px' } : {}) }}>
        <HeatRoomAudio st={view} isHostOrSolo />
        {st.phase === 'lobby' ? <HeatLobbyScreen game={game} /> : <HeatGameScreen key={me} game={game} />}
      </div>
    </div>
  )
}

/** A frame-time readout (average and worst of the last 60 frames, and how many were slower than 33 ms), so lag shows up. */
export function FpsMeter() {
  const [txt, setTxt] = useState('...')
  useEffect(() => {
    let last = 0, raf = 0
    const d: number[] = []
    let slow = 0
    const tick = (t: number) => {
      if (last) { const x = t - last; d.push(x); if (x > 33) slow++; if (d.length > 60) d.shift() }
      last = t
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const show = window.setInterval(() => { if (d.length) setTxt(`${(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(0)} fps · ${(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1)} ms · worst ${Math.max(...d).toFixed(0)} · slow ${slow}`) }, 400)
    return () => { cancelAnimationFrame(raf); window.clearInterval(show) }
  }, [])
  return <div style={{ position: 'fixed', left: 4, top: 4, zIndex: 999, padding: '3px 7px', borderRadius: 6, background: 'rgba(0,0,0,.78)', color: '#9F9', fontFamily: 'monospace', fontSize: 11, pointerEvents: 'none' }}>{txt}</div>
}
