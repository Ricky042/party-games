// Heat design G, "Papercraft Rally": a cut-paper shadowbox. Stacked paper hills drift behind a cream ribbon of road; cars are folded
// paper models; the cards are stitched paper that slide in and lift; gears are folder tabs with a folded corner. Craft is in ./g/.
import { useMemo, useRef, useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatLogEntry, HeatState } from '../../types/heat'
import { addBot, isCluttered, planAllowed, removeBot, setBotLevel, setTrack, shiftCost, trackOf } from '../../utils/heat/heatLogic'
import { cardSets, legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import type { HeatDesign, HeatDesignProps } from './types'
import { C, CarPaper, Flame, HeatSlots, PBtn, PCard, PaperDial, Root, Scallop, Sheet, dispFont, safeBottom, safeTop, useSize } from './g/kit'
import { Circuit } from './g/circuit'

const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
const short = (s: string, n = 7) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const hashParam = (k: string) => new URLSearchParams(window.location.hash.split('?')[1] ?? '').get(k)
const small = (extra = {}) => ({ fontSize: 11, fontWeight: 800, color: C.inkSoft, ...extra })

/* ------------------------------------------------------------------ shared bits */

function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <Scallop fill={C.cream} under={C.marigold} r={4} stitch={false} style={{ flex: 'none' }}>
        <div style={{ padding: '5px 14px 6px', animation: 'g-slide .5s ease-out both' }}>
          <div style={{ ...dispFont, fontSize: 17, lineHeight: 1.05 }}>{title}</div>
          <div style={small({ fontSize: 10.5 })}>{sub}</div>
        </div>
      </Scallop>
      {right}
    </div>
  )
}

const Pill = ({ children, style }: { children: ReactNode; style?: object }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 99, background: C.ink, color: C.cream, fontWeight: 800, fontSize: 11.5, boxShadow: '0 3px 0 rgba(0,0,0,.25), 0 6px 8px rgba(31,42,68,.25)', ...style }}>{children}</div>
)

/** The shadowbox: a scalloped frame round the map, and the paper panels beside it (portrait map) or under it (landscape map). */
function MapZone({ state, me, activeId, nextCorner, pad, panels, infoH = 150, ghostDist, moveFrom, flashCorners }: {
  state: HeatState; me: string; activeId?: string; nextCorner?: number; pad: number; panels: ((pw: number) => ReactNode)[]; infoH?: number; ghostDist?: number; moveFrom?: number; flashCorners?: number[]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const gap = 10
  const aw0 = w - pad * 2
  const fr = 18 // frame thickness both sides
  const sP = Math.min(((aw0 * 0.55) - fr) / 112, (h - fr) / 152)
  const sL = Math.min((aw0 - fr) / 152, (h - infoH - gap - fr) / 112)
  const land = sL > sP * 1.04
  const mapW = land ? aw0 - fr : Math.floor(112 * sP)
  const mapH = land ? h - infoH - gap - fr : h - fr
  const asideW = land ? Math.floor((aw0 - gap * (panels.length - 1)) / panels.length) : aw0 - Math.floor(112 * sP) - fr - gap
  return (
    <div ref={ref} style={{ flex: 1, minHeight: 0, padding: `4px ${pad}px 10px`, boxSizing: 'border-box', display: 'flex', flexDirection: land ? 'column' : 'row', gap, alignItems: land ? 'center' : 'stretch', justifyContent: land ? 'safe center' : 'flex-start' }}>
      {w > 0 && (
        <>
          <div style={{ flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Scallop fill={C.cream} under={C.pink} r={6} style={{ lineHeight: 0 }}>
              <div style={{ padding: 9 }}>
                <Circuit state={state} w={mapW} h={mapH} land={land} meId={me} activeId={activeId} nextCorner={nextCorner} ghostDist={ghostDist} moveFrom={moveFrom} flashCorners={flashCorners} />
              </div>
            </Scallop>
          </div>
          <div style={{ flex: land ? 'none' : 1, minHeight: 0, minWidth: 0, display: 'flex', flexDirection: land ? 'row' : 'column', gap, width: land ? '100%' : undefined }}>
            {panels.map((p, i) => <div key={i} style={{ flex: i === panels.length - 1 ? 1 : 'none', minHeight: 0, minWidth: 0, width: land ? asideW : undefined, display: 'flex', flexDirection: 'column' }}>{p(asideW)}</div>)}
          </div>
        </>
      )}
    </div>
  )
}

/** The tray the driver sits at: a deep teal sheet with a stitched edge. */
function Tray({ children, pad }: { children: ReactNode; pad: number }) {
  return (
    <div style={{ flex: 'none', position: 'relative', borderRadius: '24px 24px 0 0', background: `linear-gradient(${C.teal}, ${C.tealDeep})`, padding: `14px ${pad}px calc(${safeBottom} + 10px)`, boxShadow: `0 -3px 0 ${C.mint}, 0 -6px 0 ${C.tealNight}55, 0 -12px 22px rgba(31,42,68,.35)` }}>
      <div style={{ position: 'absolute', top: 5, left: 12, right: 12, bottom: 0, borderRadius: '19px 19px 0 0', border: `1.4px dashed ${C.cream}66`, borderBottom: 0, pointerEvents: 'none' }} />
      <div style={{ position: 'relative' }}>{children}</div>
    </div>
  )
}

const Heading = ({ children, style }: { children: ReactNode; style?: object }) => <div style={{ ...dispFont, fontSize: 12.5, color: C.inkSoft, marginBottom: 3, ...style }}>{children}</div>

function Standings({ state, me }: { state: HeatState; me: string }) {
  const rows = standings(state)
  return (
    <Sheet rot={0.5} style={{ padding: '8px 9px 7px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      <Heading>Standings</Heading>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', minHeight: 0 }}>
        {rows.map((r, i) => {
          const p = state.players[r.id]
          const you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 5px 0 5px', borderRadius: 8, background: you ? `${C.marigold}66` : 'transparent', minHeight: 20, animation: `g-slide .4s ease-out ${i * 60}ms both` }}>
              <span style={{ ...dispFont, width: 12, fontSize: 13, color: C.inkSoft }}>{r.place}</span>
              <CarPaper seat={p.seatIndex} size={18} flat />
              <span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 12.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</span>
              <span style={small({ fontSize: 10.5, whiteSpace: 'nowrap' })}>L{r.lap} · {r.space}</span>
            </div>
          )
        })}
      </div>
    </Sheet>
  )
}

const Limit = ({ n, size = 38 }: { n: number; size?: number }) => (
  <span style={{ width: size, height: size, borderRadius: size, flex: 'none', background: C.cream, border: `${Math.max(3, size * 0.1)}px solid ${C.coral}`, boxShadow: '0 2px 0 rgba(31,42,68,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', ...dispFont, fontSize: size * 0.46 }}>{n}</span>
)

function PaceCard({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <Sheet rot={-0.6} tab style={{ padding: '8px 10px', flex: 'none' }}>
      <Heading style={{ display: 'flex', justifyContent: 'space-between', paddingRight: 8 }}><span>Pace notes</span><span style={small({ fontSize: 10.5 })}>Lap {n.lap}/{n.laps}</span></Heading>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Limit n={n.corner.limit} />
        <div style={{ minWidth: 0 }}>
          <div style={{ ...dispFont, fontSize: 14, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.corner.name}</div>
          <div style={small()}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: `1.5px dashed ${C.edge}`, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: n.spin ? C.coralDeep : C.inkSoft }}>
        {n.spin ? 'Not enough Heat: you spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? C.coralDeep : C.greenDeep }}>{c.heat ? `−${c.heat} Heat` : 'free'}</b></div>
        ))}
      </div>
    </Sheet>
  )
}

/** Gear tabs: folder tabs with a folded corner. The chosen one pops up. */
function GearTabs({ p, gear, setGear, w, locked }: { p: { gear: HeatGear; engine: number }; gear: HeatGear; setGear: (g: HeatGear) => void; w: number; locked: boolean }) {
  const legal = legalGears(p)
  const gap = 5
  const tw = Math.floor((w - gap * 3) / 4)
  const th = 46
  const cols: Record<number, [string, string]> = { 1: [C.sky, C.skyDeep], 2: [C.mint, C.mintDeep], 3: ['#FFD25E', C.marigoldDeep], 4: ['#FF8C7A', C.coralDeep] }
  return (
    <div style={{ display: 'flex', gap, height: th + 8, alignItems: 'flex-end', width: w }}>
      {([1, 2, 3, 4] as HeatGear[]).map((g) => {
        const l = legal.find((x) => x.gear === g)
        const on = g === gear
        const [bg, deep] = cols[g]
        return (
          <div key={g} style={{ width: tw, height: th, position: 'relative', transform: on ? 'translateY(-8px)' : 'none', transition: 'transform .35s cubic-bezier(.3,1.7,.5,1)', filter: `drop-shadow(0 ${on ? 7 : 3}px ${on ? 5 : 2}px rgba(10,40,50,.4))` }}>
            <button disabled={!l || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`} className="g-press"
              style={{ position: 'absolute', inset: 0, border: 0, padding: 0, cursor: l ? 'pointer' : 'default', clipPath: 'polygon(0 0, calc(100% - 13px) 0, 100% 13px, 100% 100%, 0 100%)', borderRadius: 6,
                background: l ? `linear-gradient(${bg}, ${bg} 55%, ${deep}88)` : '#CFCBD9', color: l ? C.ink : '#8C8AA2', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ position: 'absolute', inset: 3, border: `1.2px dashed ${C.ink}44`, borderRadius: 4, clipPath: 'polygon(0 0, calc(100% - 11px) 0, 100% 11px, 100% 100%, 0 100%)' }} />
              <span style={{ ...dispFont, fontSize: 25, lineHeight: 1 }}>{g}</span>
              <span style={{ fontSize: 9.5, fontWeight: 800, lineHeight: 1.1, opacity: 0.85, display: 'flex', alignItems: 'center', gap: 2 }}>
                {!l ? 'locked' : l.heat > 0 ? <>−{l.heat}<Flame size={9} inner={false} flick={false} /></> : g === p.gear ? 'now' : ' '}
              </span>
            </button>
            <span style={{ position: 'absolute', top: 0, right: 0, width: 13, height: 13, background: l ? `${deep}` : '#9E9BB4', clipPath: 'polygon(0 0, 100% 100%, 0 100%)', pointerEvents: 'none', filter: 'brightness(1.05)' }} />
            {on && <span style={{ position: 'absolute', left: '50%', bottom: -9, width: 7, height: 7, marginLeft: -3.5, borderRadius: 7, background: C.marigold }} />}
          </div>
        )
      })}
    </div>
  )
}

function bestSet(hand: HeatCard[], gear: number): number[] {
  const sets = cardSets(hand, gear)
  const val = (s: HeatCard[]) => s.reduce((a, c) => a + (c === 'X' ? 2.5 : speedOf(c)), 0)
  const best = [...sets].sort((a, b) => val(b) - val(a))[0] ?? []
  const used = new Set<number>()
  const out: number[] = []
  for (const c of best) { const i = hand.findIndex((h, k) => h === c && !used.has(k)); if (i >= 0) { used.add(i); out.push(i) } }
  return out
}

/* ------------------------------------------------------------------ LOBBY */

const LV: Record<string, string> = { easy: C.greenDeep, medium: C.marigoldDeep, hard: C.coralDeep }

function Lobby({ state: initial, me }: HeatDesignProps) {
  const [st, setSt] = useState(initial)
  const upd = (n: HeatState | null) => { if (n) setSt(n) }
  const ref = useRef<HTMLDivElement>(null)
  const { w, h } = useSize(ref)
  const tight = h < 720
  const pad = w < 400 ? 12 : 16
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) upd(setBotLevel(st, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  const rowRef = useRef<HTMLDivElement>(null)
  const row = useSize(rowRef)
  const cardW = Math.floor((w - pad * 2 - 12) / 2)
  const mapH0 = row.h - (tight ? 62 : 74)
  const mapW = Math.max(30, Math.min(cardW - 22, Math.floor(mapH0 * 0.74)))
  const mapH = Math.floor(mapW / 0.74)
  const tileH = tight ? 42 : h > 850 ? 66 : 52
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      <Root tone="dawn" sunY={0.08}>
        {() => (
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${tight ? 8 : 14}px) ${pad}px calc(${safeBottom} + 12px)`, gap: tight ? 8 : 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
              <div style={{ position: 'relative', animation: 'g-pop .6s cubic-bezier(.2,1.3,.4,1) both' }}>
                <div style={{ ...dispFont, fontSize: tight ? 44 : 54, lineHeight: 0.9, letterSpacing: 2, color: C.cream, textShadow: `0 2px 0 ${C.coral}, 0 4px 0 ${C.coral}, 0 6px 0 ${C.coralDeep}, 0 8px 0 ${C.ink}, 0 12px 12px rgba(31,42,68,.3)`, transform: 'rotate(-2deg)' }}>HEAT</div>
                <Scallop fill={C.marigold} under={C.coralDeep} r={4} stitch={false} style={{ display: 'inline-block', marginTop: tight ? 10 : 14, marginLeft: 4 }}>
                  <div style={{ padding: '3px 12px 4px', ...dispFont, fontSize: 12.5, whiteSpace: 'nowrap' }}>Pedal to the Metal</div>
                </Scallop>
              </div>
              <button aria-label="Share the room code" className="g-press" style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', animation: 'g-pop .6s cubic-bezier(.2,1.3,.4,1) .1s both' }}>
                <Scallop fill={C.cream} under={C.sky} r={4.5}>
                  <div style={{ padding: tight ? '9px 14px 8px' : '11px 16px 10px', textAlign: 'center' }}>
                    <div style={small({ fontSize: 10.5 })}>Room code</div>
                    <div style={{ ...dispFont, fontSize: tight ? 27 : 32, letterSpacing: 4, lineHeight: 1.05 }}>{st.roomCode}</div>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: C.greenDeep }}>tap to share</div>
                  </div>
                </Scallop>
              </button>
            </div>

            <Sheet color={C.cream} style={{ flex: 'none', padding: tight ? '8px 10px 10px' : '10px 12px 12px', animation: 'g-pop .6s cubic-bezier(.2,1.3,.4,1) .15s both' }}>
              <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: tight ? 5 : 7 }}>
                <span style={{ ...dispFont, fontSize: 15 }}>The grid</span>
                <span style={small()}>{ids.length} of 6 cars</span>
              </div>
              <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: tight ? 6 : 8 }}>
                {slots.map((id, i) => {
                  const p = id ? st.players[id] : null
                  if (!p) {
                    return (
                      <button key={i} onClick={() => upd(addBot(st, 'medium'))} className="g-press" style={{ height: tileH, borderRadius: 12, border: `2px dashed ${C.inkSoft}77`, background: `${C.lilac}33`, color: C.inkSoft, ...dispFont, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: 'pointer' }}>
                        <span style={{ fontSize: 20, lineHeight: 1 }}>+</span> Add a bot
                      </button>
                    )
                  }
                  const you = p.id === me
                  return (
                    <div key={i} style={{ height: tileH, borderRadius: 12, position: 'relative', background: you ? '#FFF0C2' : '#FFFDF6', boxShadow: `0 2px 0 ${you ? C.marigold : C.edge}, 0 5px 6px rgba(31,42,68,.2)`, outline: you ? `2px solid ${C.marigold}` : undefined, display: 'flex', alignItems: 'center', gap: 7, padding: '0 6px 0 9px', animation: `g-pop .5s cubic-bezier(.2,1.3,.4,1) ${200 + i * 70}ms both` }}>
                      <span className="g-bob" style={{ animationDelay: `${i * 0.35}s`, display: 'flex' }}><CarPaper seat={p.seatIndex} size={tight ? 32 : 40} /></span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ ...dispFont, fontSize: 14, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                        {p.bot ? (
                          <button onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, fontSize: 11, fontWeight: 800, color: C.inkSoft, cursor: 'pointer' }}>Bot · <span style={{ color: LV[p.bot] }}>{p.bot}</span> ⟳</button>
                        ) : <div style={small()}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}</div>}
                      </div>
                      {p.bot && <button aria-label="Remove bot" onClick={() => upd(removeBot(st, p.id))} style={{ border: 0, width: 20, height: 20, borderRadius: 20, background: `${C.ink}1f`, color: C.inkSoft, fontWeight: 800, fontSize: 12, lineHeight: 1, cursor: 'pointer' }}>×</button>}
                    </div>
                  )
                })}
              </div>
            </Sheet>

            <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 12, alignItems: 'center' }}>
              {row.h > 0 && (['usa', 'gb'] as const).map((id, k) => {
                const t = HEAT_TRACKS[id]
                const on = st.settings.track === id
                return (
                  <button key={id} onClick={() => upd(setTrack(st, id))} aria-pressed={on} className="g-press" style={{ border: 0, background: 'none', padding: 0, flex: 1, minWidth: 0, cursor: 'pointer', textAlign: 'center', transform: on ? 'translateY(-4px) rotate(-1deg)' : `rotate(${k ? 0.8 : -0.5}deg)`, transition: 'transform .35s cubic-bezier(.3,1.6,.5,1)', animation: `g-pop .6s cubic-bezier(.2,1.3,.4,1) ${350 + k * 100}ms both` }}>
                    <Sheet color={on ? '#FFFDF6' : '#F3EAD8'} edge={on ? C.marigold : C.edge} style={{ padding: '8px 6px 6px', outline: on ? `2.5px solid ${C.marigold}` : undefined, outlineOffset: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'center', lineHeight: 0, position: 'relative' }}><Circuit state={st} w={mapW} h={mapH} trackId={id} showCars={false} minimal /></div>
                      <div style={{ ...dispFont, fontSize: 16, lineHeight: 1.1, marginTop: 6, position: 'relative' }}>{t.name}</div>
                      <div style={small({ position: 'relative', fontSize: 11.5 })}>{t.laps} laps · {t.corners.length} corners</div>
                    </Sheet>
                    {on && <span style={{ position: 'absolute', top: -5, right: -3, background: C.marigold, color: C.ink, borderRadius: 99, ...dispFont, fontSize: 10, padding: '2px 8px', boxShadow: '0 2px 0 rgba(31,42,68,.3)', transform: 'rotate(5deg)' }}>Chosen</span>}
                  </button>
                )
              })}
            </div>

            <PBtn big disabled={ids.length < 2} style={{ flex: 'none', animation: 'g-pop .6s cubic-bezier(.2,1.3,.4,1) .5s both' }}><Flame size={22} /> Lights out: start the race</PBtn>
          </div>
        )}
      </Root>
    </div>
  )
}

/* ------------------------------------------------------------------ PLAN */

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
  const speedTxt = prev.stuck ? '0' : prev.stress ? `${prev.min}-${prev.max}` : `${prev.fixed}`
  return (
    <Root tone="dawn" sunY={0.05}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const gap = w < 400 ? 4 : 6
        const cw = Math.floor((w - pad * 2 - gap * 6) / 7)
        const dialW = Math.min(128, Math.round(w * 0.3))
        const leftW = w - pad * 2 - dialW - 12
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="Plan your move"
              right={
                <Pill>
                  {others.map((o) => <span key={o.id} style={{ position: 'relative', display: 'flex', opacity: o.plan ? 1 : 0.4, transition: 'opacity .4s' }}><CarPaper seat={o.seatIndex} size={20} flat />{o.plan && <i style={{ position: 'absolute', right: -4, bottom: -2, width: 9, height: 9, borderRadius: 9, background: C.green, border: `1.5px solid ${C.ink}`, fontSize: 0 }} />}</span>)}
                  <span style={{ fontSize: 11, marginLeft: 2 }}>{lockedCount}/{others.length + 1} locked</span>
                </Pill>
              } />
            <MapZone state={state} me={me} pad={pad} nextCorner={notes?.corner.index} ghostDist={prev.stuck ? p.dist : p.dist + mid}
              panels={[() => <PaceCard state={state} me={me} speed={mid} shiftHeat={shiftHeat} />, () => <Standings state={state} me={me} />]} />
            <Tray pad={pad}>
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', marginBottom: 8 }}>
                <div style={{ width: leftW, flex: 'none' }}>
                  <GearTabs p={p} gear={gear} setGear={setGear} w={leftW} locked={locked} />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
                    <span style={{ ...dispFont, fontSize: 11.5, color: C.cream }}>Engine</span>
                    <HeatSlots n={Math.max(0, p.engine - shiftHeat)} size={Math.max(15, Math.min(21, (leftW - 62) / 6.6))} hot={shiftHeat} />
                  </div>
                </div>
                <PaperDial w={dialW} value={mid} lo={prev.min} hi={prev.max} display={speedTxt} sub={prev.stress ? '+flip' : undefined} />
              </div>
              <div style={{ background: `linear-gradient(${C.tealNight}, #0C6270)`, borderRadius: 14, padding: `${Math.round(cw * 0.36) + 8}px ${gap + 2}px 8px`, display: 'flex', gap, alignItems: 'flex-end', justifyContent: 'center', boxShadow: 'inset 0 4px 8px rgba(0,0,0,.4), 0 1px 0 rgba(255,255,255,.3)' }}>
                {p.hand.map((c, i) => {
                  const picked = chosenIdx.indexOf(i)
                  return <PCard key={`${i}${c}`} kind={c} w={cw} deal={i * 75 + 100} selected={picked >= 0} order={picked + 1} dim={c === 'H' && !cluttered} onClick={() => tap(i)} />
                })}
              </div>
              <div style={{ minHeight: 14, fontSize: 11.5, fontWeight: 800, textAlign: 'center', color: C.cream, margin: '7px 0 7px' }}>
                {cluttered ? 'Too few playable cards: you will stall and drop to 1st.' : ok ? `${chosen.length} card${chosen.length === 1 ? '' : 's'} set${shiftHeat ? ` · shift costs ${shiftHeat} Heat` : ''}` : `Pick ${gear} card${gear === 1 ? '' : 's'} (${chosen.length}/${gear})`}
              </div>
              <PBtn big tone={locked ? 'cream' : 'coral'} disabled={!ok} onClick={() => setLocked((l) => !l)} style={{ width: '100%' }}>
                {locked ? 'Locked in · tap to change' : <><Flame size={20} /> Lock in · speed {speedTxt}</>}
              </PBtn>
            </Tray>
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
    case 'shift': return `shifted to gear ${e.v}`
    case 'move': return `drove ${e.v}`
    case 'stuck': return 'stalled'
    case 'adr': return 'took adrenaline'
    case 'cool': return `cooled ${e.v}`
    case 'boost': return `boosted +${e.v}`
    case 'slip': return `slipstream +${e.v}`
    case 'corner': return `${c}: paid ${e.v} Heat`
    case 'spin': return `spun out at ${c}`
    default: case 'finish': return `finished ${ord(e.v)}`
  }
}

function NowMoving({ state, pid, pw }: { state: HeatState; pid: string; pw: number }) {
  const p = state.players[pid]
  const t = trackOf(state)
  const turn = state.turn
  if (!p) return null
  const crossed = turn ? cornersCrossed(t, turn.from, p.dist) : []
  const n = Math.max(1, p.played.length)
  const cw = Math.max(20, Math.min(40, Math.floor((pw - 26 - 3 * (n - 1)) / n)))
  const speed = turn?.speed ?? 0
  const next = paceNotes(state, pid, 0, 0)
  return (
    <Sheet rot={-0.5} tab style={{ padding: '8px 10px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingRight: 8 }}>
        <CarPaper seat={p.seatIndex} size={28} flat />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ ...dispFont, fontSize: 14, lineHeight: 1.05, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          <div style={small({ fontSize: 10.5 })}>Gear {p.gear} · moving</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.9 }}>
          <div style={{ ...dispFont, fontSize: 32 }}>{speed}</div>
          <div style={small({ fontSize: 9.5 })}>speed</div>
        </div>
      </div>
      <div key={pid} style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '5px 0 4px', background: `${C.lilac}33`, borderRadius: 10 }}>
        {p.played.map((c, i) => <PCard key={i} kind={c} w={cw} flip={250 + i * 160} />)}
      </div>
      {turn && <div style={small({ display: 'flex', justifyContent: 'space-between' })}><span>Space {turn.from} → {p.dist}</span><span>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: `1.5px dashed ${C.edge}`, paddingTop: 4, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: C.inkSoft, minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: C.ink }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = Math.max(0, speed - c.corner.limit)
          return <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between' }}><span>{short(c.corner.name, 11)} ({c.corner.limit})</span><b style={{ color: heat ? C.coralDeep : C.greenDeep }}>{heat ? `−${heat} Heat` : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div style={{ color: C.coralDeep, fontWeight: 800 }}>Spun out!</div>}
        {turn && turn.paid > 0 && <div>Heat paid: <b style={{ color: C.coralDeep }}>{turn.paid}</b></div>}
      </div>
    </Sheet>
  )
}

function Ledger({ state }: { state: HeatState }) {
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <Sheet rot={0.4} style={{ padding: '7px 10px', flex: 'none', maxHeight: 108, overflow: 'hidden' }}>
      <Heading>This round</Heading>
      {rows.length === 0 && <div style={small()}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.35, fontWeight: 700 }}>
            <CarPaper seat={p?.seatIndex ?? 0} size={12} flat />
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><b>{short(p?.name ?? '', 7)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </Sheet>
  )
}

const Act = ({ icon, title, sub, disabled, on, onClick }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; on?: boolean; onClick?: () => void }) => (
  <PBtn tone={on ? 'marigold' : 'cream'} disabled={disabled} onClick={onClick} style={{ minHeight: 56, padding: '0 4px', flexDirection: 'column', minWidth: 0 }}>
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      <span style={{ height: 22, display: 'flex', alignItems: 'center', ...dispFont, fontSize: 17 }}>{icon}</span>
      <span style={{ ...dispFont, fontSize: 12, lineHeight: 1 }}>{title}</span>
      <span style={{ fontSize: 9.5, fontWeight: 800, opacity: 0.75, lineHeight: 1 }}>{sub}</span>
    </span>
  </PBtn>
)

function Resolve({ state, me }: HeatDesignProps) {
  const turn = state.turn
  const stepQ = hashParam('step') as 'react' | 'slipstream' | 'discard' | null
  const step = stepQ ?? turn?.step ?? 'react'
  const mine = turn?.pid === me
  const p = state.players[me]
  const moverId = turn?.pid ?? state.order[state.turnIdx] ?? me
  const [boosted, setBoosted] = useState(!!turn?.boosted)
  const [discard, setDiscard] = useState<number[]>([])
  const [went, setWent] = useState(false)
  const cd = turn ? turn.coolLeft : 0
  const t = trackOf(state)
  const mp = state.players[moverId]
  const flash = turn && mp ? cornersCrossed(t, turn.from, mp.dist).map((c) => c.index) : []
  return (
    <Root tone="dusk" sunY={0.05}>
      {({ w }) => {
        const pad = w < 400 ? 10 : 14
        const dialW = Math.min(124, Math.round(w * 0.29))
        const cw = Math.min(54, Math.floor((w - pad * 2 - 6 * 6 - 16) / 7))
        const mover = state.players[moverId]
        const speed = (turn?.speed ?? 0) + (boosted && !turn?.boosted ? 2 : 0)
        return (
          <>
            <TopBar pad={pad} title={`Round ${state.round}`} sub="The cars move"
              right={
                <Pill style={{ gap: 3, padding: '4px 7px' }}>
                  {state.order.map((id, i) => {
                    const o = state.players[id]
                    const on = i === state.turnIdx
                    return (
                      <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 1, padding: '1px 5px 1px 3px', borderRadius: 99, background: on ? C.marigold : 'transparent', opacity: i < state.turnIdx ? 0.45 : 1, color: on ? C.ink : C.cream, transform: on ? 'scale(1.1)' : 'none', transition: 'transform .3s' }}>
                        <CarPaper seat={o.seatIndex} size={16} flat />
                        <span style={{ fontSize: 9.5, fontWeight: 900 }}>{i + 1}</span>
                      </span>
                    )
                  })}
                </Pill>
              } />
            <MapZone infoH={180} state={state} me={me} pad={pad} activeId={moverId} moveFrom={turn?.from} flashCorners={flash} nextCorner={paceNotes(state, moverId)?.corner.index}
              panels={[(pw) => <NowMoving state={state} pid={moverId} pw={pw} />, () => <Ledger state={state} />]} />
            <Tray pad={pad}>
              {mine && turn && step === 'react' && (
                <div>
                  <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
                    <PaperDial w={dialW} value={speed} display={`${speed}`} sub="speed" />
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      <span style={{ ...dispFont, fontSize: 12, color: C.cream }}>Engine · gear {p.gear}</span>
                      <HeatSlots n={p.engine} size={20} />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 7 }}>
                    <Act on={boosted} disabled={turn.boosted || p.engine < 1} onClick={() => setBoosted((b) => !b)} icon={<Flame size={21} />} title="Boost" sub={turn.boosted ? 'used' : '1 Heat, +flip'} />
                    <Act disabled={!turn.adrenaline || turn.adrUsed} icon="+1" title="Adrenaline" sub={turn.adrenaline ? '+1 speed' : 'back cars'} />
                    <Act disabled={cd < 1} icon="❄" title="Cool down" sub={cd > 0 ? `up to ${cd}` : `none in ${p.gear}`} />
                    <PBtn tone={went ? 'teal' : 'green'} onClick={() => setWent(true)} style={{ minHeight: 56, padding: 0, fontSize: 21 }}>{went ? 'Off!' : 'Go ›'}</PBtn>
                  </div>
                </div>
              )}
              {mine && turn && step === 'slipstream' && (
                <div>
                  <div style={{ ...dispFont, fontSize: 19, color: C.cream, display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span className="g-bob" style={{ display: 'flex' }}><CarPaper seat={p.seatIndex} size={30} flat /></span> Slipstream?
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: C.cream, margin: '4px 0 10px', lineHeight: 1.35 }}>You are tucked right behind another car. Draft for 2 more spaces, with no extra speed.</div>
                  <div style={{ display: 'flex', gap: 10 }}>
                    <PBtn tone="green" big style={{ flex: 1 }}>Yes, draft +2</PBtn>
                    <PBtn tone="cream" big style={{ flex: 1 }}>No, stay put</PBtn>
                  </div>
                </div>
              )}
              {mine && turn && step === 'discard' && (
                <div>
                  <div style={{ ...dispFont, fontSize: 16, color: C.cream, marginBottom: 4 }}>Discard any cards, then draw to 7</div>
                  <div style={{ background: `linear-gradient(${C.tealNight}, #0C6270)`, borderRadius: 14, padding: `${Math.round(cw * 0.36) + 8}px 8px 8px`, display: 'flex', gap: 6, justifyContent: 'center', boxShadow: 'inset 0 4px 8px rgba(0,0,0,.4)', marginBottom: 10 }}>
                    {p.hand.map((c, i) => <PCard key={`${i}${c}`} kind={c} w={cw} deal={i * 60} selected={discard.includes(i)} onClick={() => setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))} />)}
                  </div>
                  <PBtn big tone="coral" style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</PBtn>
                </div>
              )}
              {!mine && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ ...dispFont, fontSize: 12, color: C.cream }}>Engine</span><HeatSlots n={p.engine} size={20} /></div>
                  <div style={{ flex: 1 }}>
                    <div style={{ ...dispFont, fontSize: 17, color: C.cream }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: C.cream, opacity: 0.9, marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
                  </div>
                </div>
              )}
            </Tray>
          </>
        )
      }}
    </Root>
  )
}

const design: HeatDesign = { Lobby, Plan, Resolve }
export default design
