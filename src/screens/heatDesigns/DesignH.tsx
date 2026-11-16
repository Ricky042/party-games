// Heat design H, "Pixel Pole Position": a 16-bit arcade racer. Pixel sprites, a palette-cycling road, a CRT over everything,
// bitmap type, LED gauges and high-score standings. Local taps only. Craft pieces live in ./h/.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatPlayer, HeatState } from '../../types/heat'
import { HEAT_COOLDOWN, addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { ArcadeBtn, Bulbs, C, Flame, PX, PixelCard, RearCar, SL, TopCar, colorOf, label, pbox, safeBottom, safeTop, useFonts, useSize } from './h/kit'
import { LAND_ASPECT, MAP_ASPECT, MapView, PixelTrack } from './h/map'
import { Backdrop } from './h/scene'

const ord = (n: number) => `${n}${n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH'}`
const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}.` : s)
const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
const pad2 = (n: number) => String(n).padStart(2, '0')

/* ------------------------------------------------------------------ the frame: backdrop, CRT, size */

function Root({ children, hz = 0.3, road = true, slow, dim }: { children: (s: { w: number; h: number }) => ReactNode; hz?: number; road?: boolean; slow?: boolean; dim?: number }) {
  useFonts()
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  return (
    <div ref={ref} className="hx-root" style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: C.bg, color: C.white, fontFamily: SL }}>
      {w > 0 && <Backdrop w={w} h={h} hz={Math.round(h * hz)} road={road} rate={slow ? 'slow' : 'fast'} dim={dim} />}
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>{w > 0 && children({ w, h })}</div>
      <div className="hx-crt-glow" /><div className="hx-crt" /><div className="hx-roll" />
    </div>
  )
}

const Tag = ({ children, c = C.cyan, s = 9 }: { children: ReactNode; c?: string; s?: number }) => (
  <div style={{ fontFamily: PX, fontSize: s, color: c, letterSpacing: 0, lineHeight: 1.3, textShadow: `0 0 6px ${c}99` }}>{children}</div>
)

/** a dark LED window */
const Led = ({ children, style }: { children: ReactNode; style?: React.CSSProperties }) => (
  <div style={{ ...pbox('#3a1d8a', '#05010d', 2, { padding: '5px 6px' }), boxShadow: '-2px 0 0 0 #3a1d8a, 2px 0 0 0 #3a1d8a, 0 -2px 0 0 #3a1d8a, 0 2px 0 0 #3a1d8a, inset 0 0 12px rgba(25,227,255,.12)', ...style }}>{children}</div>
)

function HeatCells({ engine, ghost = 0, size = 16, cols = 3 }: { engine: number; ghost?: number; size?: number; cols?: number }) {
  const total = 6
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, auto)`, gap: 3, justifyContent: 'center' }}>
      {Array.from({ length: total }, (_, i) => {
        const lit = i < engine
        const burning = i >= engine - ghost && i < engine
        return <span key={i} className={burning ? 'hx-blink-f' : undefined} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: size * 0.9, height: size * 1.05, background: lit ? '#2a0a14' : '#0a0618', boxShadow: `inset 0 0 0 1px ${lit ? '#7a1a1a' : '#241a45'}` }}><Flame size={size * 0.8} dim={!lit} anim={lit} /></span>
      })}
    </div>
  )
}

/* ------------------------------------------------------------------ LOBBY */

function Lobby({ state: initial, me }: HeatDesignProps) {
  const [st, setSt] = useState(initial)
  const upd = (n: HeatState | null) => { if (n) setSt(n) }
  const bottomRef = useRef<HTMLDivElement>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const bot = useSize(bottomRef), top = useSize(topRef)
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) upd(setBotLevel(st, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  return (
    <Root hz={0.27}>
      {({ w, h }) => {
        const pad = w < 400 ? 12 : 16
        const small = h < 720
        const tiny = w < 380
        const regionH = h - bot.h - top.h
        const rowH = Math.max(60, regionH / 3)
        const scales = [0.7, 0.85, 1]
        const bwMax = Math.min(w * 0.27, 112, (rowH - 34) * 1.55)
        return (
          <>
            {/* the marquee */}
            <div ref={topRef} style={{ padding: `calc(${safeTop} + ${small ? 8 : 14}px) ${pad}px 4px`, display: 'flex', gap: 10, alignItems: 'stretch', flex: 'none' }}>
              <div className="hx-drop" style={{ ...pbox(C.pink, '#16052e', 3, { flex: 1, padding: small ? '8px 8px 6px' : '10px 10px 8px', boxShadow: `-3px 0 0 0 ${C.pink}, 3px 0 0 0 ${C.pink}, 0 -3px 0 0 ${C.pink}, 0 3px 0 0 ${C.pink}, 0 0 18px 2px rgba(255,46,136,.55)` }) }}>
                <Bulbs n={tiny ? 15 : 18} w={tiny ? 168 : 200} />
                <div style={{ fontFamily: PX, fontSize: small ? 36 : 44, lineHeight: 1, color: C.yellow, margin: small ? '8px 0 5px' : '10px 0 7px', letterSpacing: 3, textShadow: `3px 3px 0 ${C.red}, 6px 6px 0 #4a0f84, 0 0 22px rgba(255,225,74,.5)` }}>HEAT</div>
                <Tag c={C.cyan} s={small ? 8 : 9}>PEDAL TO THE METAL</Tag>
              </div>
              <div className="hx-drop" style={{ animationDelay: '.12s', display: 'flex', flexDirection: 'column', gap: 4, justifyContent: 'center', width: small ? 104 : 118 }}>
                <Led style={{ textAlign: 'center', padding: '8px 4px 7px' }}>
                  <div style={{ ...label, fontSize: 10, color: C.dim }}>ROOM CODE</div>
                  <div style={{ fontFamily: PX, fontSize: small ? 15 : 17, color: C.green, letterSpacing: 1, margin: '6px 0 5px', textShadow: `0 0 8px ${C.green}` }}>{st.roomCode}</div>
                  <div className="hx-blink" style={{ ...label, fontSize: 9, color: C.yellow }}>TAP TO SHARE</div>
                </Led>
              </div>
            </div>

            {/* the grid: you are one of the cars */}
            <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
              <div style={{ textAlign: 'center', padding: '2px 0', flex: 'none' }}>
                <span className="hx-blink" style={{ fontFamily: PX, fontSize: 9, color: C.white, background: 'rgba(7,1,15,.7)', padding: '3px 8px', letterSpacing: 1 }}>{ids.length < 6 ? 'INSERT COIN' : 'GRID FULL'} <b style={{ color: C.yellow }}>{ids.length}/6</b></span>
              </div>
              {[0, 1, 2].map((row) => (
                <div key={row} style={{ flex: 1, minHeight: 0, display: 'flex', justifyContent: 'center', gap: Math.round(w * (0.1 + row * 0.07)), alignItems: 'center', padding: `0 ${pad}px` }}>
                  {[0, 1].map((col) => {
                    const i = row * 2 + col
                    const id = slots[i]
                    const p = id ? st.players[id] : null
                    const sc = scales[row]
                    const bw = Math.round(bwMax * sc)
                    const stag = col === 1 ? -Math.round(rowH * 0.14) : 0
                    const plateW = Math.max(bw + 14, 84 * (0.8 + sc * 0.2))
                    if (!p) {
                      return (
                        <button key={col} className="hx-btn hx-rise" onClick={() => upd(addBot(st, 'medium'))} style={{ animationDelay: `${i * 70}ms`, background: 'none', border: 0, padding: 0, transform: `translateY(${stag}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5, width: plateW }}>
                          <RearCar color="#8d7fc4" w={bw} ghost />
                          <div className="hx-blink" style={{ ...pbox(C.yellow, 'rgba(7,1,15,.8)', 2, { padding: '5px 6px', width: plateW - 10 }), fontFamily: PX, fontSize: 7, color: C.yellow, textAlign: 'center', lineHeight: 1.4 }}>+ ADD CPU</div>
                        </button>
                      )
                    }
                    const you = p.id === me
                    const lvC = p.bot === 'hard' ? C.red : p.bot === 'medium' ? C.orange : C.green
                    return (
                      <div key={col} className="hx-rise" style={{ animationDelay: `${i * 70}ms`, transform: `translateY(${stag}px)`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: plateW, position: 'relative' }}>
                        <div className="hx-idle" style={{ animationDelay: `${i * 0.17}s`, position: 'relative' }}>
                          <RearCar color={colorOf(p.seatIndex)} w={bw} />
                          {you && <span className="hx-blink-f" style={{ position: 'absolute', left: '50%', top: -15, transform: 'translateX(-50%)', fontFamily: PX, fontSize: 8, color: C.yellow, textShadow: '1px 1px 0 #000', whiteSpace: 'nowrap' }}>▼ YOU</span>}
                          <span style={{ position: 'absolute', right: -4, bottom: -4, fontFamily: PX, fontSize: 8, color: C.white, textShadow: '1px 1px 0 #000' }}>P{i + 1}</span>
                        </div>
                        <div style={{ ...pbox(you ? C.yellow : '#4a2aa0', 'rgba(7,1,15,.88)', 2, { padding: '4px 5px 5px', width: plateW - 10, textAlign: 'center' }) }} className={you ? 'hx-pulse' : undefined}>
                          <div style={{ fontFamily: PX, fontSize: 8, color: colorOf(p.seatIndex), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'uppercase' }}>{short(p.name, 8)}</div>
                          {p.bot ? (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, marginTop: 4 }}>
                              <button className="hx-btn" onClick={() => cycle(p.id)} style={{ border: 0, padding: '2px 4px', background: lvC, color: C.dark, ...label, fontSize: 9, lineHeight: 1 }}>CPU {p.bot === 'medium' ? 'MED' : p.bot.toUpperCase()}</button>
                              <button className="hx-btn" aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, padding: '2px 4px', background: '#3a1d5a', color: C.white, ...label, fontSize: 9, lineHeight: 1 }}>X</button>
                            </div>
                          ) : (
                            <div style={{ ...label, fontSize: 9, color: you ? C.yellow : C.dim, marginTop: 4, lineHeight: 1 }}>{p.isHost ? 'HOST' : 'DRIVER'}{you ? ' 1UP' : ''}</div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>

            {/* course select + start */}
            <div ref={bottomRef} className="hx-rise" style={{ flex: 'none', padding: `0 ${pad}px calc(${safeBottom} + 12px)`, animationDelay: '.3s' }}>
              <div style={{ ...pbox('#4a2aa0', 'rgba(10,3,24,.94)', 3, { padding: '8px 8px 4px' }) }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Tag c={C.cyan} s={8}>SELECT COURSE</Tag>
                  <span style={{ ...label, fontSize: 9, color: C.dim }}>TAP TO CHANGE</span>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  {(['usa', 'gb'] as const).map((id) => {
                    const t = HEAT_TRACKS[id]
                    const on = st.settings.track === id
                    const mh = small ? 54 : 64, mw = Math.round(mh * MAP_ASPECT)
                    return (
                      <button key={id} className={`hx-btn ${on ? 'hx-pulse' : ''}`} onClick={() => upd(setTrack(st, id))} style={{ ['--c' as string]: C.yellow, flex: 1, minWidth: 0, border: 0, padding: 0, margin: 3, textAlign: 'left', color: C.white, background: on ? '#2a1170' : '#120830', display: 'flex', gap: 7, alignItems: 'center', boxShadow: `0 0 0 3px ${on ? C.yellow : '#2d1670'}` }}>
                        <div style={{ lineHeight: 0, flex: 'none', borderRight: `3px solid ${on ? C.yellow : '#2d1670'}`, filter: on ? undefined : 'saturate(.5) brightness(.75)' }}><PixelTrack track={t} w={mw} h={mh} ps={2} /></div>
                        <div style={{ minWidth: 0, padding: '2px 4px 2px 0' }}>
                          <div style={{ fontFamily: PX, fontSize: tiny ? 9 : 10, color: on ? C.yellow : C.white, lineHeight: 1.3, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{id === 'gb' ? 'GREAT BRIT' : t.name}</div>
                          <div style={{ ...label, fontSize: 10, color: C.cyan, marginTop: 4, lineHeight: 1.2 }}>{t.laps} LAPS</div>
                          <div style={{ ...label, fontSize: 10, color: C.pink, lineHeight: 1.2 }}>{t.corners.length} CORNERS</div>
                        </div>
                        {on && <span className="hx-blink-f" style={{ position: 'absolute', right: 4, top: 2, fontFamily: PX, fontSize: 8, color: C.yellow }}>◄</span>}
                      </button>
                    )
                  })}
                </div>
                <ArcadeBtn tone="green" blink disabled={ids.length < 2} style={{ width: 'calc(100% - 6px)', fontSize: small ? 12 : 14 }}>
                  <Flame size={18} /> <span className={ids.length < 2 ? undefined : 'hx-blink'} style={{ animationDuration: '1.4s' }}>PRESS START</span> <Flame size={18} />
                </ArcadeBtn>
              </div>
            </div>
          </>
        )
      }}
    </Root>
  )
}

/* ------------------------------------------------------------------ shared: HUD, map zone, standings, pace */

function Hud({ left, mid, right, pad }: { left: ReactNode; mid?: ReactNode; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 2px`, flex: 'none' }}>
      <div className="hx-drop" style={{ ...pbox('#4a2aa0', 'rgba(7,1,15,.88)', 3, { padding: '6px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }) }}>
        <div>{left}</div>{mid}<div>{right}</div>
      </div>
    </div>
  )
}

function Standings({ state, me, flex = 1 }: { state: HeatState; me: string; flex?: number }) {
  const rows = standings(state)
  return (
    <div style={{ ...pbox('#4a2aa0', 'rgba(7,1,15,.9)', 2, { padding: '5px 5px 4px', flex, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }) }}>
      <Tag c={C.yellow} s={7}>HI-SCORE</Tag>
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-around', flex: 1, minHeight: 0, marginTop: 3 }}>
        {rows.map((r, i) => {
          const p = state.players[r.id]
          const you = r.id === me
          return (
            <div key={r.id} className="hx-slide" style={{ animationDelay: `${i * 60}ms`, display: 'flex', alignItems: 'center', gap: 4, padding: '1px 2px', background: you ? 'rgba(255,225,74,.18)' : 'transparent', boxShadow: you ? `inset 2px 0 0 ${C.yellow}` : undefined, minHeight: 17 }}>
              <span style={{ fontFamily: PX, fontSize: 7, width: 22, color: i === 0 ? C.yellow : i === 1 ? C.white : i === 2 ? C.orange : C.dim }}>{ord(r.place)}</span>
              <span style={{ width: 7, height: 7, background: colorOf(p.seatIndex), display: 'block', flex: 'none', boxShadow: '0 0 0 1px #000' }} />
              <span style={{ ...label, fontSize: 10, flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: you ? C.yellow : C.white }}>{short(p.name, 8)}</span>
              <span style={{ ...label, fontSize: 9, color: C.dim, whiteSpace: 'nowrap' }}>L{r.lap}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const LimitSign = ({ n, size = 28, hot }: { n: number; size?: number; hot?: boolean }) => (
  <span className={hot ? 'hx-flash' : undefined} style={{ width: size, height: size, flex: 'none', background: C.white, boxShadow: `0 0 0 2px #000, inset 0 0 0 3px ${C.red}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: PX, fontSize: size * 0.4, color: C.dark }}>{n}</span>
)

function PaceCard({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <div style={{ ...pbox('#4a2aa0', 'rgba(7,1,15,.9)', 2, { padding: '5px 5px 5px', flex: 'none' }) }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}><Tag c={C.cyan} s={7}>PACE NOTES</Tag><span style={{ ...label, fontSize: 9, color: C.dim }}>LAP {n.lap}/{n.laps}</span></div>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', margin: '5px 0 4px' }}>
        <LimitSign n={n.corner.limit} hot />
        <div style={{ minWidth: 0 }}>
          <div style={{ ...label, fontSize: 10, color: C.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.15 }}>{n.corner.name}</div>
          <div style={{ ...label, fontSize: 9, color: C.yellow, lineHeight: 1.2 }}>{n.corner.away} AHEAD</div>
        </div>
      </div>
      <div style={{ borderTop: '2px dotted #3a1d8a', paddingTop: 3, ...label, fontSize: 9, lineHeight: 1.35, color: n.spin ? C.red : C.dim }}>
        {n.spin ? <span className="hx-blink-f">NO HEAT: SPIN OUT!</span> : n.crossed.length === 0 ? <span style={{ color: C.green }}>CLEAR ROAD AT {speed}</span> : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 3 }}><span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{short(c.name, 9)} {c.limit}</span><b style={{ color: c.heat ? C.red : C.green }}>{c.heat ? `-${c.heat}` : 'OK'}</b></div>
        ))}
      </div>
    </div>
  )
}

/** the map in a CRT bezel; portrait with the info column beside it, or turned landscape with the panels underneath: whichever is bigger */
function MapZone({ state, me, activeId, nextCorner, spinId, pad, panels }: { state: HeatState; me: string; activeId?: string; nextCorner?: number; spinId?: string; pad: number; panels: ReactNode[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 8, bez = 6, sideMin = w < 400 ? 124 : 138, infoMin = 138
  const aw = w - pad * 2
  const pW = Math.max(60, Math.min(Math.floor((h - bez * 2 - 8) * MAP_ASPECT), aw - sideMin - gap - bez * 2 - 6))
  const lW = Math.floor(Math.min(aw - bez * 2 - 6, (h - infoMin - gap - bez * 2 - 6) * LAND_ASPECT))
  const land = lW * (lW / LAND_ASPECT) > pW * (pW / MAP_ASPECT) * 1.04
  const mapW = land ? lW : pW
  const mapH = Math.floor(mapW / (land ? LAND_ASPECT : MAP_ASPECT))
  const bezel = { ...pbox('#4a2aa0', '#05010d', 3, { flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: 3, boxShadow: `-3px 0 0 0 ${C.cyan}, 3px 0 0 0 ${C.cyan}, 0 -3px 0 0 ${C.cyan}, 0 3px 0 0 ${C.cyan}, 0 0 20px rgba(25,227,255,.35)` }) }
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `3px ${pad}px 4px`, display: 'flex', flexDirection: land ? 'column' : 'row', gap, alignItems: land ? 'center' : 'stretch', justifyContent: land ? 'flex-start' : undefined }}>
      {w > 0 && (
        <>
          <div className="hx-pop" style={{ ...bezel, width: mapW + bez * 2, height: land ? mapH + bez * 2 : undefined }}>
            <MapView state={state} w={mapW} h={mapH} meId={me} activeId={activeId} nextCorner={nextCorner} spinId={spinId} land={land} />
          </div>
          <div style={{ flex: 1, minWidth: 0, minHeight: 0, width: land ? '100%' : undefined, display: 'flex', flexDirection: land ? 'row' : 'column', gap: land ? 8 : 6, paddingTop: 2, alignItems: land ? 'flex-start' : undefined }}>
            {panels.map((p, i) => <div key={i} style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, flex: 1, maxHeight: '100%', overflow: 'hidden' }}>{p}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

function Dash({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ flex: 'none', position: 'relative', background: 'linear-gradient(#150833, #0a0420)', padding: `10px ${pad}px calc(${safeBottom} + 10px)`, boxShadow: `0 -3px 0 0 ${C.pink}, 0 -6px 0 0 #4a0f84, 0 -10px 24px rgba(255,46,136,.35)` }}>
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ PLAN */

function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) {
    const i = hand.findIndex((h, k) => h === c && !used.has(k))
    if (i >= 0) { used.add(i); out.push(i) }
  }
  return out
}

function SpeedLed({ value, text, sub, max = 20, lo, w = 0 }: { value: number; text: string; sub?: boolean; max?: number; lo?: number; w?: number }) {
  const cells = 12
  const lit = Math.min(cells, Math.round((value / max) * cells))
  const loC = Math.min(cells, Math.round(((lo ?? value) / max) * cells))
  void w
  return (
    <Led style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
      <div style={{ ...label, fontSize: 9, color: C.dim, lineHeight: 1 }}>SPEED</div>
      <div key={text} className="hx-num" style={{ fontFamily: PX, fontSize: sub ? 18 : 26, lineHeight: 1, margin: '6px 0 6px', color: C.cyan, textShadow: `0 0 10px ${C.cyan}, 0 0 2px #fff` }}>{text}</div>
      <div style={{ display: 'flex', gap: 2, justifyContent: 'center' }}>
        {Array.from({ length: cells }, (_, i) => {
          const on = i < lit, sure = i < loC
          const col = i < 7 ? C.green : i < 10 ? C.yellow : C.red
          return <i key={i} className={on && !sure ? 'hx-blink-f' : undefined} style={{ width: 5, height: 9, display: 'block', background: on ? col : '#1b1236', boxShadow: on ? `0 0 5px ${col}` : undefined }} />
        })}
      </div>
    </Led>
  )
}

function GearBox({ p, gear, setGear, locked, gs }: { p: HeatPlayer; gear: HeatGear; setGear: (g: HeatGear) => void; locked: boolean; gs: number }) {
  const legal = legalGears(p)
  return (
    <div style={{ flex: 'none' }}>
      <div style={{ ...label, fontSize: 9, color: C.dim, lineHeight: 1, margin: '0 0 4px 3px' }}>GEAR <b style={{ color: C.white }}>NOW {p.gear}</b></div>
      <div style={{ display: 'flex', gap: 1 }}>
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g)
          const on = g === gear
          return (
            <button key={g} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`} className="hx-btn"
              style={{ position: 'relative', width: gs, height: gs + 6, margin: 3, border: 0, padding: 0, fontFamily: PX, fontSize: 14, color: on ? C.dark : ok ? C.white : '#4a3f78', background: on ? C.yellow : ok ? '#2a1478' : '#120a2a',
                boxShadow: `-3px 0 0 0 ${on ? C.white : ok ? '#5b2bd1' : '#241a45'}, 3px 0 0 0 ${on ? C.white : ok ? '#5b2bd1' : '#241a45'}, 0 -3px 0 0 ${on ? C.white : ok ? '#5b2bd1' : '#241a45'}, 0 3px 0 0 ${on ? C.white : ok ? '#5b2bd1' : '#241a45'}` + (on ? `, 0 0 14px 2px ${C.yellow}` : '') }}>
              {g}
              {ok && ok.heat > 0 && <span style={{ position: 'absolute', bottom: -9, right: -8, background: '#000', padding: 1 }}><Flame size={11} /></span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me]
  const [gear, setGearS] = useState<HeatGear>(p.gear)
  const [sel, setSel] = useState<number[]>(() => bestSet(p.hand, p.gear))
  const [locked, setLocked] = useState(false)
  const cluttered = isCluttered(p.hand, gear)
  const chosenIdx = useMemo(() => {
    if (!cluttered) return sel.slice(0, gear)
    const play = p.hand.map((c, i) => (isPlayable(c) ? i : -1)).filter((i) => i >= 0)
    const need = Math.min(gear - play.length, p.hand.length - play.length)
    const hs = p.hand.map((c, i) => (c === 'H' ? i : -1)).filter((i) => i >= 0).slice(0, need)
    return [...play, ...hs]
  }, [cluttered, sel, gear, p.hand])
  const chosen = chosenIdx.map((i) => p.hand[i])
  const ok = planAllowed(p, gear, chosen)
  const prev = speedPreview(p, chosen)
  const shiftHeat = shiftCost(p, gear) ?? 0
  const mid = prev.stuck ? 0 : Math.round((prev.min + prev.max) / 2)
  const notes = paceNotes(state, me, mid, shiftHeat)
  const setGear = (g: HeatGear) => { if (locked) return; setGearS(g); setSel(bestSet(p.hand, g)) }
  const tap = (i: number) => {
    if (locked || cluttered || p.hand[i] === 'H') return
    setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length >= gear ? [...s.slice(1), i] : [...s, i]))
  }
  const others = state.seatOrder.filter((id) => id !== me).map((id) => state.players[id])
  const lockedCount = others.filter((o) => o.plan).length + (locked ? 1 : 0)
  const text = prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`
  return (
    <Root hz={0.2} slow dim={0.35}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const cw = Math.floor((w - pad * 2) / 7) - 6
        const gs = Math.max(26, Math.min(36, Math.floor((w - pad * 2) * 0.42 / 4) - 8))
        return (
          <>
            <Hud pad={pad}
              left={<><div style={{ fontFamily: PX, fontSize: 10, color: C.yellow }}>RND {pad2(state.round)}</div><div style={{ ...label, fontSize: 9, color: C.cyan, marginTop: 3 }}>PLAN YOUR MOVE</div></>}
              right={<div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <div style={{ display: 'flex', gap: 3 }}>{others.map((o) => <span key={o.id} style={{ display: 'flex', opacity: o.plan ? 1 : 0.28, position: 'relative' }}><TopCar color={colorOf(o.seatIndex)} h={16} big />{o.plan && <i style={{ position: 'absolute', right: -2, bottom: -1, width: 5, height: 5, background: C.green, boxShadow: `0 0 5px ${C.green}` }} />}</span>)}</div>
                <div style={{ fontFamily: PX, fontSize: 8, color: C.green }}>{lockedCount}/{others.length + 1}<div style={{ ...label, fontSize: 8, color: C.dim, marginTop: 2 }}>LOCKED</div></div>
              </div>} />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index}
              panels={[<PaceCard key="p" state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, <Standings key="s" state={state} me={me} />]} />
            <Dash pad={pad}>
              <div style={{ display: 'flex', alignItems: 'stretch', gap: 6, marginBottom: 6 }}>
                <GearBox p={p} gear={gear} setGear={setGear} locked={locked} gs={gs} />
                <SpeedLed value={mid} text={text} sub={prev.stress > 0} lo={prev.stuck ? 0 : prev.min} />
                <Led style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                  <div style={{ ...label, fontSize: 9, color: C.dim, lineHeight: 1 }}>HEAT</div>
                  <HeatCells engine={p.engine} ghost={shiftHeat} size={w < 400 ? 15 : 17} />
                </Led>
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', padding: `${Math.round(cw * 0.26) + 4}px 0 2px`, margin: '0 -2px' }}>
                {p.hand.map((c, i) => {
                  const picked = chosenIdx.indexOf(i)
                  return <PixelCard key={`${i}${c}`} kind={c} w={cw} selected={picked >= 0} order={picked >= 0 ? picked + 1 : undefined} dim={c === 'H' && !cluttered} onClick={() => tap(i)} delay={i * 55} dx={(3 - i) * 28} />
                })}
              </div>
              <div style={{ ...label, minHeight: 12, fontSize: 10, textAlign: 'center', color: cluttered ? C.red : C.cyan, margin: '3px 0 1px' }}>
                {cluttered ? 'TOO FEW CARDS: YOU WILL STALL' : ok ? `${chosen.length} CARD${chosen.length === 1 ? '' : 'S'} SET${shiftHeat ? ' · SHIFT -1 HEAT' : ''}` : `PICK ${gear} CARD${gear === 1 ? '' : 'S'} (${chosen.length}/${gear})`}
              </div>
              <ArcadeBtn tone={locked ? 'dark' : 'yellow'} disabled={!ok} onClick={() => setLocked((l) => !l)} blink={ok && !locked} style={{ width: 'calc(100% - 6px)' }}>
                {locked ? 'LOCKED IN: TAP TO CHANGE' : <><Flame size={16} /> LOCK IN · SPEED {text}</>}
              </ArcadeBtn>
            </Dash>
          </>
        )
      }}
    </Root>
  )
}

/* ------------------------------------------------------------------ RESOLVE */

const logLine = (state: HeatState, e: HeatLogEntry): string => {
  const t = trackOf(state)
  const c = e.c >= 0 ? t.corners[e.c]?.name ?? 'corner' : ''
  switch (e.k) {
    case 'shift': return `SHIFT TO ${e.v}`
    case 'move': return `DROVE ${e.v}`
    case 'stuck': return 'STALLED'
    case 'adr': return 'ADRENALINE'
    case 'cool': return `COOLED ${e.v}`
    case 'boost': return `BOOST +${e.v}`
    case 'slip': return `DRAFT +${e.v}`
    case 'corner': return `${short(c, 8)} -${e.v} HEAT`
    case 'spin': return `SPUN @ ${short(c, 8)}`
    default: case 'finish': return `FINISH ${ord(e.v)}`
  }
}

function NowMoving({ state, pid, spin }: { state: HeatState; pid: string; spin: boolean }) {
  const p = state.players[pid]
  const t = trackOf(state)
  const turn = state.turn
  const side = useRef<HTMLDivElement>(null)
  const { w } = useSize(side)
  if (!p) return null
  const crossed = turn ? cornersCrossed(t, turn.from, p.dist) : []
  const n = Math.max(1, p.played.length)
  const cw = Math.max(18, Math.min(34, Math.floor((w - 12) / n) - 6))
  const speed = turn?.speed ?? 0
  const next = paceNotes(state, pid, 0, 0)
  return (
    <div ref={side} style={{ ...pbox(colorOf(p.seatIndex), 'rgba(7,1,15,.92)', 2, { padding: '5px 5px 4px', flex: 'none', display: 'flex', flexDirection: 'column', gap: 4 }), boxShadow: `-2px 0 0 0 ${colorOf(p.seatIndex)}, 2px 0 0 0 ${colorOf(p.seatIndex)}, 0 -2px 0 0 ${colorOf(p.seatIndex)}, 0 2px 0 0 ${colorOf(p.seatIndex)}, 0 0 14px ${colorOf(p.seatIndex)}66` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <TopCar color={colorOf(p.seatIndex)} h={20} big />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: PX, fontSize: 8, color: colorOf(p.seatIndex), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', textTransform: 'uppercase' }}>{short(p.name, 7)}</div>
          <div style={{ ...label, fontSize: 9, color: C.dim, lineHeight: 1.2 }}>GEAR {p.gear}</div>
        </div>
        <div key={speed} className="hx-num" style={{ fontFamily: PX, fontSize: 18, color: C.cyan, textShadow: `0 0 8px ${C.cyan}` }}>{speed}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', margin: '0 -3px' }}>
        {p.played.map((c, i) => <PixelCard key={`${i}${c}${p.dist}`} kind={c} w={cw} anim="flip" delay={i * 140} />)}
      </div>
      <div style={{ ...label, fontSize: 9, lineHeight: 1.35, color: C.dim, borderTop: '2px dotted #3a1d8a', paddingTop: 3 }}>
        {crossed.length === 0 ? <span>NO CORNER.{next && <> NEXT <b style={{ color: C.white }}>{next.corner.limit}</b> IN {next.corner.away}</>}</span> : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{short(c.corner.name, 9)} {c.corner.limit}</span><b className={heat ? 'hx-flash' : undefined} style={{ color: heat ? C.red : C.green }}>{heat ? `-${heat}` : 'OK'}</b></div>
        })}
        {(spin || (turn && turn.spun >= 0)) && <div className="hx-blink-f" style={{ color: C.red, fontFamily: PX, fontSize: 8, marginTop: 2 }}>SPIN OUT!</div>}
        {turn && turn.paid > 0 && <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>PAID {turn.paid} <Flame size={10} /></div>}
      </div>
    </div>
  )
}

function Ledger({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <div style={{ ...pbox('#4a2aa0', 'rgba(7,1,15,.9)', 2, { padding: '5px 5px 3px', flex: 1, minHeight: 0, overflow: 'hidden' }) }}>
      <Tag c={C.pink} s={7}>REPLAY</Tag>
      <div style={{ marginTop: 3 }}>
        {rows.length === 0 && <div style={{ ...label, fontSize: 9, color: C.dim }}>NOBODY HAS MOVED</div>}
        {rows.map((e) => {
          const p = state.players[e.pid]
          return (
            <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 4, ...label, fontSize: 9, lineHeight: 1.45 }}>
              <i style={{ width: 6, height: 6, background: colorOf(p?.seatIndex ?? 0), display: 'block', flex: 'none' }} />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: C.white }}>{short(p?.name ?? '', 5)} <span style={{ color: C.dim }}>{logLine(state, e)}</span></span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

const RBtn = ({ icon, title, sub, tone, disabled, on, onClick }: { icon?: ReactNode; title: string; sub: string; tone: 'yellow' | 'cyan' | 'pink'; disabled?: boolean; on?: boolean; onClick?: () => void }) => (
  <ArcadeBtn tone={disabled ? 'dark' : tone} disabled={disabled} on={on} onClick={onClick} small style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '6px 6px', gap: 6, minWidth: 0 }}>
    {icon ? <span style={{ width: 16, display: 'flex', justifyContent: 'center', flex: 'none', fontFamily: PX, fontSize: 11 }}>{icon}</span> : null}
    <span style={{ minWidth: 0 }}>
      <span style={{ display: 'block', fontFamily: PX, fontSize: 7, whiteSpace: 'nowrap' }}>{title}</span>
      <span style={{ display: 'block', ...label, fontSize: 9, marginTop: 3, whiteSpace: 'nowrap', opacity: 0.85 }}>{sub}</span>
    </span>
  </ArcadeBtn>
)

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = turn?.pid === me || stepQ !== null
  const p = state.players[me]
  const moverId = stepQ ? me : turn?.pid ?? state.order[state.turnIdx] ?? me
  const forceSpin = hashParam('spin') === '1'
  const spinId = forceSpin || (turn && turn.spun >= 0) ? moverId : undefined
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [discard, setDiscard] = useState<number[]>([])
  const speed = (turn?.speed ?? 0)
  const cd = turn ? turn.coolLeft : 0
  const mover = state.players[moverId]
  return (
    <Root hz={0.2} slow dim={0.35}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const cw = Math.min(54, Math.floor((w - pad * 2) / 7) - 6)
        return (
          <>
            <Hud pad={pad}
              left={<><div style={{ fontFamily: PX, fontSize: 10, color: C.yellow }}>RND {pad2(state.round)}</div><div style={{ ...label, fontSize: 9, color: C.pink, marginTop: 3 }}>THE CARS MOVE</div></>}
              right={<div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                {state.order.map((id, i) => {
                  const o = state.players[id]
                  const on = i === state.turnIdx
                  return <span key={id} className={on ? 'hx-bob' : undefined} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, opacity: i < state.turnIdx ? 0.35 : 1 }}>
                    <TopCar color={colorOf(o.seatIndex)} h={17} big />
                    <i style={{ fontFamily: PX, fontStyle: 'normal', fontSize: 7, color: on ? C.dark : C.dim, background: on ? C.yellow : 'transparent', padding: '1px 2px' }}>{i + 1}</i>
                  </span>
                })}
              </div>} />
            <MapZone state={state} me={me} pad={pad} activeId={moverId} spinId={spinId} nextCorner={paceNotes(state, moverId)?.corner.index}
              panels={[<NowMoving key="n" state={state} pid={moverId} spin={!!spinId} />, <Ledger key="l" state={state} />]} />
            <Dash pad={pad}>
              {mine && step === 'react' && (
                <div style={{ display: 'flex', alignItems: 'stretch', gap: 5 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, width: 74, flex: 'none' }}>
                    <SpeedLed value={speed + (boosted && !turn?.boosted ? 2 : 0)} text={`${speed}`} />
                  </div>
                  <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 0, minWidth: 0 }}>
                    <RBtn tone="pink" on={boosted} disabled={!!turn?.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={14} />} title="BOOST" sub={turn?.boosted ? 'USED' : '1 HEAT'} />
                    <RBtn tone="yellow" disabled={!turn?.adrenaline || !!turn?.adrUsed} icon={null} title="ADRENALINE" sub={turn?.adrenaline ? '+1 SPEED' : 'BACK CARS'} />
                    <RBtn tone="cyan" disabled={cd < 1} icon={null} title="COOL DOWN" sub={cd > 0 ? `UP TO ${cd}` : 'NONE'} />
                    <ArcadeBtn tone="green" blink style={{ fontSize: 14 }}>GO! ›</ArcadeBtn>
                  </div>
                  <Led style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
                    <div style={{ ...label, fontSize: 9, color: C.dim, lineHeight: 1 }}>HEAT</div>
                    <HeatCells engine={p.engine} ghost={boosted && !turn?.boosted ? 1 : 0} size={15} />
                  </Led>
                </div>
              )}
              {mine && step === 'slipstream' && (
                <div>
                  <div className="hx-blink" style={{ fontFamily: PX, fontSize: 12, color: C.cyan, textShadow: `0 0 8px ${C.cyan}`, display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}><TopCar color={colorOf(p.seatIndex)} h={20} big /> SLIPSTREAM!</div>
                  <div style={{ ...label, fontSize: 11, color: "#c4b9f0", margin: "0 0 8px", lineHeight: 1.35 }}>You are tucked behind a car: draft 2 free spaces, no extra speed.</div>
                  <div style={{ display: 'flex' }}>
                    <ArcadeBtn tone="green" style={{ flex: 1 }}>DRAFT +2</ArcadeBtn>
                    <ArcadeBtn tone="dark" style={{ flex: 1 }}>NO, STAY</ArcadeBtn>
                  </div>
                </div>
              )}
              {mine && step === 'discard' && (
                <div>
                  <div style={{ fontFamily: PX, fontSize: 9, color: C.yellow, marginBottom: 4, lineHeight: 1.4 }}>DISCARD ANY, DRAW TO 7</div>
                  <div style={{ display: 'flex', justifyContent: 'center', padding: `${Math.round(cw * 0.26) + 4}px 0 2px`, margin: '0 -2px' }}>
                    {p.hand.map((c, i) => <PixelCard key={`${i}${c}`} kind={c} w={cw} selected={discard.includes(i)} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} delay={i * 45} dx={(3 - i) * 20} />)}
                  </div>
                  <ArcadeBtn tone="yellow" blink style={{ width: 'calc(100% - 6px)', marginTop: 4 }}>{discard.length ? `DISCARD ${discard.length} + DRAW` : 'KEEP ALL + DRAW'}</ArcadeBtn>
                </div>
              )}
              {!mine && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Led style={{ flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <div style={{ ...label, fontSize: 9, color: C.dim, lineHeight: 1 }}>HEAT</div>
                    <HeatCells engine={p.engine} size={15} />
                  </Led>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="hx-blink" style={{ fontFamily: PX, fontSize: 10, color: C.yellow, lineHeight: 1.4 }}>{mover ? `${short(mover.name, 9).toUpperCase()} DRIVING` : 'CARS MOVING'}</div>
                    <div style={{ ...label, fontSize: 10, color: C.dim, marginTop: 4, lineHeight: 1.3 }}>YOUR TURN COMES. YOU ARE IN GEAR {p.gear}.</div>
                  </div>
                </div>
              )}
            </Dash>
          </>
        )
      }}
    </Root>
  )
}

void HEAT_COOLDOWN

const design: HeatDesign = { Lobby, Plan, Resolve }
export default design
