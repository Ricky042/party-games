// Heat design E, "Illuminated Manuscript": ink-black vellum and gold leaf, rubricated red, gilded borders and knotwork,
// numeral roundels, the circuit as a gilded road, cards as tarot-like gilded faces, a lectern for the cockpit.
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { HeatBotLevel, HeatCard, HeatGear, HeatPlayer, HeatState, HeatTrackId } from '../../types/heat'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { HEAT_BOT_NAMES, HEAT_MAX_PLAYERS, HEAT_MIN_CARS, isCluttered, planAllowed, trackOf } from '../../utils/heat/heatLogic'
import { legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { cornerLines } from '../../utils/heat/heatMove'
import { isPlayable, speedOf } from '../../utils/heat/heatDeck'
import type { HeatDesign, HeatDesignProps } from './types'
import { Btn, C, CardFace, F, GOLD_TEXT, HeatGauge, Initial, Knot, Label, Page, Plate, Roundel, Rule, SEAL, roman, sealInk } from './e/kit'
import { Circuit, MiniCircuit } from './e/track'
import type { TrackCar } from './e/track'

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
const nameOf = (st: HeatState, id: string) => st.players[id]?.name ?? '?'
const seatOf = (st: HeatState, id: string) => st.players[id]?.seatIndex ?? 0

function Seal({ st, id, d }: { st: HeatState; id: string; d: number }) {
  const s = seatOf(st, id) % SEAL.length
  const me = false
  return (
    <div style={{ width: d, height: d, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, ${SEAL[s]}, ${SEAL[s]}aa 120%)`, boxShadow: `0 0 0 1.5px ${C.ink}, 0 0 0 2.5px ${me ? C.goldHi : C.goldLo}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.cap, fontWeight: 700, fontSize: d * 0.5, color: sealInk(s), flexShrink: 0 }}>
      {nameOf(st, id).slice(0, 1).toUpperCase()}
    </div>
  )
}

function carsOn(st: HeatState, me: string, active?: string): TrackCar[] {
  return st.seatOrder.map((id) => st.players[id]).filter(Boolean).map((p) => ({ id: p.id, name: p.name, dist: p.dist, lane: p.lane, seat: p.seatIndex, me: p.id === me, active: p.id === active }))
}

/** ---------------------------------------------------------------- LOBBY: the grid */
interface Slot { id: string; name: string; host: boolean; me: boolean; bot?: HeatBotLevel }
const LEVELS: HeatBotLevel[] = ['easy', 'medium', 'hard']
const LEVEL_NAME: Record<HeatBotLevel, string> = { easy: 'Novice', medium: 'Journeyman', hard: 'Master' }

function Gems({ level }: { level: HeatBotLevel }) {
  const n = LEVELS.indexOf(level) + 1
  return (
    <div style={{ display: 'flex', gap: 3 }} aria-label={LEVEL_NAME[level]}>
      {[1, 2, 3].map((i) => <div key={i} style={{ width: 8, height: 8, transform: 'rotate(45deg)', background: i <= n ? `linear-gradient(135deg, ${C.goldHi}, ${C.goldLo})` : 'transparent', boxShadow: `0 0 0 1px ${i <= n ? C.ink : C.dim}, 0 0 0 2px ${i <= n ? C.gold : 'transparent'}` }} />)}
    </div>
  )
}

function Lobby({ state, me }: HeatDesignProps) {
  const [track, setTrack] = useState<HeatTrackId>(state.settings.track)
  const [slots, setSlots] = useState<Slot[]>(() => state.seatOrder.map((id) => state.players[id]).map((p) => ({ id: p.id, name: p.name, host: p.isHost, me: p.id === me, bot: p.bot })))
  const [added, setAdded] = useState(0)
  const free = HEAT_MAX_PLAYERS - slots.length
  const addBot = () => { if (free <= 0) return; setSlots([...slots, { id: `b${added}`, name: HEAT_BOT_NAMES[(slots.length + added) % HEAT_BOT_NAMES.length], host: false, me: false, bot: 'medium' }]); setAdded(added + 1) }
  const cycle = (id: string) => setSlots(slots.map((s) => (s.id === id && s.bot ? { ...s, bot: LEVELS[(LEVELS.indexOf(s.bot) + 1) % 3] } : s)))
  const drop = (id: string) => setSlots(slots.filter((s) => s.id !== id))
  const code = state.roomCode.toUpperCase()
  const iAmHost = state.hostId === me
  return (
    <Page pad={12}>
      {(b) => {
        const tall = b.h >= 880, short = b.h < 700
        const rowH = clamp((b.h - 470) / 6 + 8, 30, 54)
        const initD = short ? 54 : tall ? 80 : 68
        const tile = short ? 30 : 38
        return (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: initD * 0.12, marginTop: short ? 2 : 6 }}>
              <Initial letter="H" d={initD} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <div style={{ fontFamily: F.disp, fontWeight: 900, fontSize: initD * 0.88, lineHeight: 0.92, letterSpacing: '.04em', ...GOLD_TEXT, filter: 'drop-shadow(0 2px 0 rgba(0,0,0,.8))' }}>EAT</div>
              </div>
            </div>
            <div style={{ textAlign: 'center', fontFamily: F.body, fontStyle: 'italic', fontSize: short ? 13 : 15, color: C.mut, marginTop: short ? 0 : 3 }}>Pedal to the Metal · a chronicle of the circuit</div>
            <Knot h={short ? 10 : 12} style={{ marginTop: short ? 3 : 7 }} />

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: short ? 4 : 6, marginTop: short ? 2 : 6 }}>
              <Label>The Word of Entry</Label>
              <div style={{ display: 'flex', gap: 6 }}>
                {code.split('').map((ch, i) => (
                  <div key={i} style={{ width: tile, height: tile * 1.12, borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.disp, fontWeight: 900, fontSize: tile * 0.68, background: `linear-gradient(160deg, ${C.vel2}, ${C.ink})`, border: `1.5px solid ${C.gold}`, boxShadow: `inset 0 0 0 2px ${C.ink}, inset 0 0 0 3px ${C.goldLo}, 0 3px 8px rgba(0,0,0,.5)` }}>
                    <span style={{ ...GOLD_TEXT }}>{ch}</span>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: short ? 6 : 12 }}>
              <Label style={{ fontSize: 11 }}>The Starting Grid</Label>
              <div style={{ flex: 1 }}><Rule /></div>
              <div style={{ fontFamily: F.cap, fontWeight: 700, fontSize: 12, color: C.goldHi }}>{slots.length}<span style={{ color: C.dim }}> / {HEAT_MAX_PLAYERS}</span></div>
            </div>

            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', paddingTop: 4 }}>
              {Array.from({ length: HEAT_MAX_PLAYERS }).map((_, i) => {
                const s = slots[i]
                const indent = i % 2 ? Math.min(22, b.w * 0.05) : 0
                const wrap = { height: rowH, marginLeft: indent, display: 'flex', alignItems: 'center', gap: 8, position: 'relative' as const }
                if (!s) {
                  const first = i === slots.length
                  return (
                    <button key={i} onClick={first ? addBot : undefined} style={{ ...wrap, width: `calc(100% - ${indent}px)`, padding: '0 8px', borderRadius: 6, border: `1.5px dashed ${first ? C.gold : '#4a3b1f'}`, opacity: first ? 1 : 0.55, textAlign: 'left' }}>
                      <Roundel d={rowH * 0.74} label={i + 1} dim />
                      <span style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 15, color: first ? C.goldHi : C.dim }}>{first ? 'Summon a bot driver' : 'An empty place'}</span>
                      {first && <span style={{ marginLeft: 'auto', fontFamily: F.cap, fontWeight: 700, fontSize: 18, color: C.gold }}>+</span>}
                    </button>
                  )
                }
                const seat = (state.players[s.id]?.seatIndex ?? i) % SEAL.length
                return (
                  <div key={s.id} style={{ ...wrap, width: `calc(100% - ${indent}px)`, padding: '0 8px', borderRadius: 6, background: s.me ? 'linear-gradient(90deg, rgba(217,173,79,.2), rgba(217,173,79,.04))' : 'rgba(255,255,255,.025)', boxShadow: `inset 0 0 0 1px ${s.me ? C.gold : '#3a2d18'}` }}>
                    <Roundel d={rowH * 0.74} label={i + 1} tone={s.me ? 'gold' : 'ink'} />
                    <div style={{ width: rowH * 0.5, height: rowH * 0.5, borderRadius: '50%', background: SEAL[seat], boxShadow: `0 0 0 1.5px ${C.ink}, 0 0 0 2.5px ${C.goldLo}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: F.cap, fontWeight: 700, fontSize: rowH * 0.27, color: sealInk(seat), flexShrink: 0 }}>{s.name.slice(0, 1)}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: F.cap, fontWeight: 700, fontSize: clamp(rowH * 0.34, 12, 17), color: C.cream, letterSpacing: '.04em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</div>
                      <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 12, color: C.mut, lineHeight: 1.1 }}>{s.me ? (s.host ? 'You · the host' : 'You') : s.host ? 'The host' : s.bot ? LEVEL_NAME[s.bot] + ' · bot' : 'Driver'}</div>
                    </div>
                    {s.bot && (
                      <button onClick={() => cycle(s.id)} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 4px' }} aria-label="Change level">
                        <Gems level={s.bot} />
                      </button>
                    )}
                    {s.bot && iAmHost && <button onClick={() => drop(s.id)} style={{ width: 22, height: 22, color: C.dim, fontFamily: F.cap, fontSize: 18, lineHeight: '20px' }} aria-label="Remove">×</button>}
                  </div>
                )
              })}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Label style={{ fontSize: 11 }}>The Circuit</Label>
              <div style={{ flex: 1 }}><Rule /></div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
              {(['usa', 'gb'] as HeatTrackId[]).map((id) => {
                const t = HEAT_TRACKS[id], on = track === id
                return (
                  <button key={id} onClick={() => setTrack(id)} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, padding: short ? '4px 8px' : '6px 8px', borderRadius: 6, textAlign: 'left', position: 'relative', background: on ? 'linear-gradient(160deg, #2c2111, #14100a)' : 'rgba(255,255,255,.02)', border: `1.5px solid ${on ? C.goldHi : '#4a3b1f'}`, boxShadow: on ? `0 0 0 1px ${C.ink}, 0 0 14px rgba(217,173,79,.35)` : 'none', opacity: on ? 1 : 0.7 }}>
                    <MiniCircuit track={t} w={short ? 26 : 32} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: F.cap, fontWeight: 700, fontSize: 14, color: on ? C.goldHi : C.mut, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.name}</div>
                      <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 12, color: C.mut, lineHeight: 1.2 }}>{t.laps} laps · {t.corners.length} corners</div>
                      <div style={{ fontFamily: F.body, fontSize: 11, color: C.dim, lineHeight: 1.2 }}>{t.spaces} spaces</div>
                    </div>
                    {on && <div style={{ position: 'absolute', top: -7, right: -5 }}><Roundel d={20} tone="red" label="✓" size={11} /></div>}
                  </button>
                )
              })}
            </div>

            <Btn h={short ? 42 : 52} tone="gold" disabled={slots.length < HEAT_MIN_CARS} style={{ marginTop: short ? 8 : 12 }} sub={short ? undefined : `${slots.length} cars await the lamps`}>Begin the Race</Btn>
            <button style={{ alignSelf: 'center', marginTop: short ? 4 : 8, fontFamily: F.body, fontStyle: 'italic', fontSize: 13, color: C.dim, textDecoration: 'underline', textDecorationColor: C.goldDk }}>Leave the room</button>
          </>
        )
      }}
    </Page>
  )
}

/** ---------------------------------------------------------------- shared bits */
function Header({ state, right, sub }: { state: HeatState; right?: ReactNode; sub: string }) {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 42 }}>
        <Roundel d={38} tone="red" label={roman(state.round)} size={state.round > 8 ? 12 : 15} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontFamily: F.cap, fontWeight: 700, fontSize: 16, letterSpacing: '.12em', textTransform: 'uppercase', ...GOLD_TEXT, lineHeight: 1.1 }}>Round {state.round}</div>
          <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 13, color: C.mut, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{sub}</div>
        </div>
        {right}
      </div>
      <Knot h={11} style={{ marginTop: 3 }} />
    </>
  )
}

function Standings({ st, me, rows }: { st: HeatState; me: string; rows: number }) {
  const t = trackOf(st)
  const list = standings(st).slice(0, rows)
  return (
    <Plate style={{ flex: 1, minHeight: 0, padding: '7px 8px 5px', display: 'flex', flexDirection: 'column' }}>
      <Label style={{ marginBottom: 4 }}>The Field</Label>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        {list.map((r) => {
          const mine = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '2px 3px', borderRadius: 4, background: mine ? 'rgba(217,173,79,.18)' : undefined, boxShadow: mine ? `inset 0 0 0 1px ${C.goldLo}` : undefined }}>
              <div style={{ width: 16, textAlign: 'center', fontFamily: F.cap, fontWeight: 700, fontSize: 12, color: r.place === 1 ? C.goldHi : C.mut }}>{roman(r.place)}</div>
              <div style={{ width: 11, height: 11, borderRadius: '50%', background: SEAL[seatOf(st, r.id) % SEAL.length], boxShadow: `0 0 0 1px ${C.ink}, 0 0 0 2px ${C.goldLo}`, flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: F.cap, fontWeight: mine ? 700 : 600, fontSize: 12, color: mine ? C.goldHi : C.cream, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.15 }}>{nameOf(st, r.id)}</div>
                <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 10.5, color: C.dim, whiteSpace: 'nowrap', lineHeight: 1.1 }}>{r.finished ? 'home' : `lap ${r.lap} · space ${r.space}`}</div>
              </div>
            </div>
          )
        })}
      </div>
      <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 10, color: C.dim, textAlign: 'right', marginTop: 2 }}>{t.name}</div>
    </Plate>
  )
}

/** The corners, as a legend: limit roundel, name, how far into the lap. */
function CornerKey({ st, hot }: { st: HeatState; hot?: number }) {
  const t = trackOf(st)
  return (
    <Plate style={{ flex: 1, minHeight: 0, padding: '6px 7px', overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <Label style={{ fontSize: 9 }}>The Corners</Label>
      {t.corners.map((c, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, opacity: hot === undefined || hot === i ? 1 : 0.7 }}>
          <Roundel d={22} tone={hot === i ? 'gold' : 'red'} label={c.limit} size={11} on={hot === i} />
          <div style={{ flex: 1, minWidth: 0, fontFamily: F.cap, fontWeight: 600, fontSize: 11, color: hot === i ? C.goldHi : C.cream, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</div>
        </div>
      ))}
    </Plate>
  )
}

/** The track row: the circuit (with the corner legend under it when there is room) on the left, whatever the caller puts on the right. */
function TrackRow({ st, me, active, trail, hot, right, key2 }: { st: HeatState; me: string; active?: string; trail?: { from: number; to: number }; hot?: number; right: ReactNode; key2?: boolean }) {
  const t = trackOf(st)
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, marginTop: 8, containerType: 'size' }}>
      <div style={{ width: 'min(56cqw, calc(100cqh * .6))', height: '100%', display: 'flex', flexDirection: 'column', gap: 7, flexShrink: 0 }}>
        <Plate tone="deep" style={{ width: '100%', ...(key2 ? { aspectRatio: '100 / 166', flexShrink: 0 } : { flex: 1, minHeight: 0 }), padding: '6px 8px' }}>
          <Circuit track={t} cars={carsOn(st, me, active)} trail={trail} hot={hot} />
        </Plate>
        {key2 && <CornerKey st={st} hot={hot} />}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>{right}</div>
    </div>
  )
}

/** The lectern: the desk the cockpit sits on. */
function Lectern({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ position: 'relative', marginTop: 9, padding: '10px 10px 9px', borderRadius: '10px 10px 6px 6px', background: 'linear-gradient(180deg, #2a1d0f 0%, #1a120a 30%, #100b06 100%)', border: `1.5px solid ${C.gold}`, boxShadow: `inset 0 0 0 2px ${C.ink}, inset 0 0 0 3px ${C.goldLo}, inset 0 8px 14px rgba(255,220,140,.05), 0 -6px 18px rgba(0,0,0,.5)`, flexShrink: 0, ...style }}>
      <div style={{ position: 'absolute', left: '50%', top: -9, transform: 'translateX(-50%)', width: 74, height: 14, background: `linear-gradient(180deg, ${C.goldHi}, ${C.goldLo})`, clipPath: 'polygon(0 100%, 12% 0, 88% 0, 100% 100%)', opacity: 0.95 }} />
      {children}
    </div>
  )
}

function PaceCard({ st, me, speed, shift }: { st: HeatState; me: string; speed: number; shift: number }) {
  const n = paceNotes(st, me, speed, shift)
  if (!n) return null
  const nxt = n.corner
  return (
    <Plate style={{ padding: '7px 8px', flexShrink: 0 }}>
      <Label style={{ marginBottom: 5 }}>Pace Notes</Label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Roundel d={44} tone="red" label={nxt.limit} size={22} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: F.cap, fontWeight: 700, fontSize: 13, color: C.goldHi, lineHeight: 1.1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{nxt.name}</div>
          <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 12, color: C.mut, lineHeight: 1.2 }}>{nxt.away} {nxt.away === 1 ? 'space' : 'spaces'} on · limit {nxt.limit}</div>
          <div style={{ fontFamily: F.body, fontSize: 11, color: C.dim, lineHeight: 1.2 }}>Lap {n.lap}/{n.laps} · {n.toFinish} to go</div>
        </div>
      </div>
    </Plate>
  )
}

/** ---------------------------------------------------------------- PLAN */
const bestPick = (hand: HeatCard[], gear: number): number[] => {
  const idx = hand.map((_, i) => i).filter((i) => isPlayable(hand[i]) && hand[i] !== 'X').sort((a, b) => speedOf(hand[b]) - speedOf(hand[a]))
  return idx.slice(0, gear)
}

function HandRow({ cards, w, sel, onTap, dimH, forced }: { cards: HeatCard[]; w: number; sel: Set<number>; onTap?: (i: number) => void; dimH?: boolean; forced?: Set<number> }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: w * 0.24 }}>
      {cards.map((c, i) => (
        <button key={i} onClick={() => onTap?.(i)} style={{ padding: 0, display: 'block', marginLeft: i ? -Math.round(w * 0.14) : 0, zIndex: sel.has(i) || forced?.has(i) ? 3 : 1, position: 'relative' }} aria-label={c}>
          <CardFace kind={c} w={w} selected={sel.has(i) || forced?.has(i)} lift={sel.has(i) || forced?.has(i)} dim={dimH && c === 'H' && !sel.has(i)} />
        </button>
      ))}
    </div>
  )
}

function Plan({ state, me }: HeatDesignProps) {
  const p = state.players[me] as HeatPlayer
  const t = trackOf(state)
  const gears = legalGears(p)
  const [gear, setGear] = useState<HeatGear>(p.gear)
  const [sel, setSel] = useState<Set<number>>(() => new Set(bestPick(p.hand, p.gear)))
  const [locked, setLocked] = useState(false)
  const stuck = isCluttered(p.hand, gear)
  const eff = useMemo(() => {
    if (!stuck) return sel
    const out = new Set<number>()
    p.hand.forEach((c, i) => { if (isPlayable(c)) out.add(i) })
    let need = gear - out.size
    p.hand.forEach((c, i) => { if (c === 'H' && need > 0) { out.add(i); need-- } })
    return out
  }, [stuck, sel, p.hand, gear])
  const cards = [...eff].map((i) => p.hand[i])
  const ok = planAllowed(p, gear, cards)
  const sp = speedPreview(p, cards)
  const shift = gears.find((g) => g.gear === gear)?.heat ?? 0
  const pace = paceNotes(state, me, sp.stuck ? 0 : sp.max, shift)
  const others = state.order.filter((id) => id !== me)
  const done = others.filter((id) => state.players[id]?.plan).length
  const pick = (g: HeatGear) => { setGear(g); setLocked(false); setSel(new Set(bestPick(p.hand, g))) }
  const tap = (i: number) => {
    if (locked || stuck || !isPlayable(p.hand[i])) return
    const n = new Set(sel)
    if (n.has(i)) n.delete(i)
    else if (n.size < gear) n.add(i)
    else { const first = [...n][0]; n.delete(first); n.add(i) }
    setSel(n)
  }
  return (
    <Page pad={11}>
      {(b) => {
        const short = b.h < 700
        const cw = clamp(Math.floor((b.w - 32) / 6.2), 44, 66)
        const gd = short ? 38 : 44
        const crossing = pace?.crossed ?? []
        return (
          <>
            <Header state={state} sub={`${t.name} · lap ${pace?.lap ?? 1} of ${t.laps} · choose gear and cards`} right={
              <div style={{ textAlign: 'right' }}>
                <div style={{ display: 'flex', gap: 4, justifyContent: 'flex-end' }}>
                  {others.map((id) => <div key={id} style={{ width: 12, height: 12, borderRadius: '50%', background: state.players[id]?.plan ? SEAL[seatOf(state, id) % 6] : 'transparent', boxShadow: `0 0 0 1px ${C.ink}, 0 0 0 2px ${state.players[id]?.plan ? C.goldHi : C.dim}` }} />)}
                </div>
                <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 11, color: C.dim, marginTop: 4 }}>{done} of {others.length} sealed</div>
              </div>
            } />
            <TrackRow st={state} me={me} active={me} hot={pace?.corner.index} key2={b.h >= 760} right={
              <>
                <PaceCard st={state} me={me} speed={sp.stuck ? 0 : sp.max} shift={shift} />
                <Standings st={state} me={me} rows={6} />
              </>
            } />
            <Lectern>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Label style={{ marginBottom: 5 }}>Gear</Label>
                  <div style={{ display: 'flex', gap: 7 }}>
                    {([1, 2, 3, 4] as HeatGear[]).map((g) => {
                      const lg = gears.find((x) => x.gear === g)
                      return (
                        <button key={g} onClick={() => lg && pick(g)} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                          <Roundel d={gd} tone={g === gear ? 'gold' : 'ink'} label={roman(g)} on={g === gear} dim={!lg} glow={g === gear} size={gd * 0.4} />
                          <span style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 10, lineHeight: 1, color: lg?.heat ? C.redHi : C.dim }}>{lg?.heat ? `−${lg.heat} Heat` : g === p.gear ? 'current' : lg ? 'free' : 'out of reach'}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div style={{ textAlign: 'center', flexShrink: 0 }}>
                  <Label style={{ marginBottom: 4 }}>Speed</Label>
                  <Roundel d={short ? 54 : 62} tone="red" on size={short ? 26 : 30} font={F.disp} glow>{sp.stuck ? '—' : sp.fixed + (sp.stress ? '+' : '')}</Roundel>
                  <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 11, color: C.mut, marginTop: 2, lineHeight: 1 }}>{sp.stuck ? 'stalled' : sp.stress ? `${sp.min} – ${sp.max}` : 'certain'}</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: short ? 5 : 8, minHeight: 28 }}>
                <div style={{ flexShrink: 0 }}>
                  <Label style={{ marginBottom: 3, fontSize: 9 }}>Engine</Label>
                  <HeatGauge n={p.engine} max={t.heat} pending={shift} size={short ? 14 : 16} />
                </div>
                <div style={{ flex: 1, minWidth: 0, fontFamily: F.body, fontStyle: 'italic', fontSize: 12, lineHeight: 1.2, textAlign: 'right', color: pace?.spin ? C.redHi : C.mut }}>
                  {stuck ? `Too few cards for gear ${gear}: you will stall, and pay Heat.` : pace?.spin ? `Spin out! ${crossing.map((c) => c.name).join(', ')} would take ${pace.heat} Heat.` : crossing.length ? crossing.map((c) => `${c.name}: ${c.heat ? `−${c.heat} Heat` : 'clear'}`).join(' · ') : 'The road ahead is clear at this pace.'}
                </div>
              </div>
              <div style={{ marginTop: 2 }}>
                <HandRow cards={p.hand} w={cw} sel={sel} forced={stuck ? eff : undefined} onTap={tap} dimH />
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: short ? 5 : 8 }}>
                <Btn h={short ? 42 : 50} tone={locked ? 'ink' : 'red'} disabled={!ok} onClick={() => setLocked(!locked)} style={{ flex: 1 }} sub={short ? undefined : locked ? 'tap to unseal' : `${cards.length} of ${gear} cards chosen`}>{locked ? 'Sealed' : 'Seal Your Plan'}</Btn>
              </div>
            </Lectern>
          </>
        )
      }}
    </Page>
  )
}

/** ---------------------------------------------------------------- RESOLVE */
function logLine(st: HeatState, e: HeatState['log'][number]): string {
  const n = nameOf(st, e.pid)
  const cn = st.settings.track ? trackOf(st).corners[e.c]?.name : ''
  switch (e.k) {
    case 'shift': return `${n} shifts to gear ${e.v}`
    case 'move': return `${n} runs ${e.v} spaces`
    case 'stuck': return `${n} stalls, short of cards`
    case 'adr': return `${n} takes adrenaline`
    case 'cool': return `${n} cools ${e.v}`
    case 'boost': return `${n} boosts (+${e.v})`
    case 'slip': return `${n} slips ${e.v} spaces`
    case 'corner': return `${n} pays ${e.v} Heat at ${cn}`
    case 'spin': return `${n} spins out at ${cn}`
    default: case 'finish': return `${n} finishes ${roman(e.v)}`
  }
}

function Resolve({ state, me }: HeatDesignProps) {
  const p = state.players[me] as HeatPlayer
  const t = trackOf(state)
  const turn = state.turn
  const actId = turn?.pid
  const act = actId ? state.players[actId] : undefined
  const mine = actId === me
  const [dis, setDis] = useState<Set<number>>(new Set())
  const lines = cornerLines(t, turn?.from ?? 0, act?.dist ?? 0)
  const hotIdx = lines.length ? lines[0].index : paceNotes(state, actId ?? me, 0, 0)?.corner.index
  const recent = state.log.slice(-7)
  const idxDone = state.turnIdx
  return (
    <Page pad={11}>
      {(b) => {
        const short = b.h < 700
        const cw = clamp(Math.floor((b.w - 32) / 6.3), 40, 58)
        const od = short ? 26 : 30
        const hasHeat = p.hand.includes('H')
        const step = turn?.step
        return (
          <>
            <Header state={state} sub={`${t.name} · cars on the move`} right={
              <div style={{ display: 'flex', gap: 4 }}>
                {state.order.slice(0, 6).map((id, i) => (
                  <div key={id} style={{ position: 'relative' }}>
                    <Roundel d={od} label={nameOf(state, id).slice(0, 1)} tone={id === actId ? 'gold' : 'ink'} on={id === actId} dim={i < idxDone && id !== actId} size={od * 0.42} glow={id === actId} />
                    {id === me && <div style={{ position: 'absolute', left: '50%', bottom: -5, width: 6, height: 6, marginLeft: -3, transform: 'rotate(45deg)', background: C.goldHi }} />}
                  </div>
                ))}
              </div>
            } />
            <TrackRow st={state} me={me} active={actId} trail={turn && act ? { from: turn.from, to: act.dist } : undefined} hot={hotIdx} key2={b.h >= 760} right={
              <>
                <Plate style={{ padding: '7px 8px', flexShrink: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    {actId ? <Seal st={state} id={actId} d={26} /> : null}
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontFamily: F.cap, fontWeight: 700, fontSize: 14, color: C.goldHi, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: 1.1 }}>{mine ? 'You' : act ? act.name : 'The cars settle'}</div>
                      <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 11, color: C.mut, lineHeight: 1.1 }}>{act ? `gear ${roman(act.gear)} · ${turn?.adrenaline ? 'adrenaline' : 'moving'}` : 'next round'}</div>
                    </div>
                    {turn && <Roundel d={36} tone="red" size={turn.speed > 9 ? 15 : 19} font={F.disp} on label={turn.speed} />}
                  </div>
                  {act && (
                    <div style={{ display: 'flex', gap: 3, marginTop: 6, justifyContent: 'flex-start', minHeight: 22 }}>
                      {act.played.map((c, i) => <CardFace key={i} kind={c} w={22} />)}
                    </div>
                  )}
                </Plate>
                <Plate style={{ flexShrink: 0, padding: '7px 8px' }}>
                  <Label style={{ marginBottom: 4 }}>Corner Checks</Label>
                  {lines.length === 0 ? (
                    <div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 12, color: C.mut, lineHeight: 1.2 }}>No corner line crossed this turn.</div>
                  ) : lines.slice(0, 3).map((l) => {
                    const over = Math.max(0, (turn?.speed ?? 0) - l.limit)
                    return (
                      <div key={l.index} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                        <Roundel d={22} tone="red" label={l.limit} size={11} />
                        <div style={{ flex: 1, minWidth: 0, fontFamily: F.cap, fontWeight: 600, fontSize: 11, color: C.cream, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.corners[l.index].name}</div>
                        <div style={{ fontFamily: F.body, fontSize: 12, color: over ? C.redHi : C.green, fontWeight: 700 }}>{over ? `−${over}` : 'ok'}</div>
                      </div>
                    )
                  })}
                  {turn && turn.spun >= 0 && <div style={{ fontFamily: F.cap, fontWeight: 700, fontSize: 11, color: C.redHi, letterSpacing: '.1em', textTransform: 'uppercase' }}>Spun out</div>}
                </Plate>
                <Plate style={{ flex: 1, minHeight: 0, padding: '7px 8px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                  <Label style={{ marginBottom: 4 }}>The Chronicle</Label>
                  <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                    {recent.map((e, i) => <div key={e.n} style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 11.5, lineHeight: 1.3, color: i === recent.length - 1 ? C.cream : C.mut, paddingLeft: 9, position: 'relative' }}><span style={{ position: 'absolute', left: 0, top: 4, width: 4, height: 4, transform: 'rotate(45deg)', background: C.gold }} />{logLine(state, e)}</div>)}
                  </div>
                </Plate>
              </>
            } />
            <Lectern>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flexShrink: 0 }}>
                  <Label style={{ marginBottom: 3, fontSize: 9 }}>Engine</Label>
                  <HeatGauge n={p.engine} max={t.heat} size={short ? 14 : 16} />
                </div>
                <div style={{ flex: 1, textAlign: 'right', fontFamily: F.body, fontStyle: 'italic', fontSize: 13, lineHeight: 1.2, color: C.mut }}>
                  {mine ? (step === 'react' ? 'Your car is revealed. React, or go.' : step === 'slipstream' ? 'A car lies ahead: take the slipstream?' : 'Set aside cards, then draw to seven.') : act ? `${act.name} is moving. Wait your turn.` : 'The cars settle.'}
                </div>
              </div>
              {mine && step === 'react' && turn && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1.25fr', gap: 6, marginTop: short ? 5 : 8 }}>
                  <Btn h={short ? 40 : 48} tone="ink" disabled={p.engine < 1 || turn.boosted} sub={short ? undefined : '1 Heat'} style={{ letterSpacing: '.06em' }}>Boost</Btn>
                  <Btn h={short ? 40 : 48} tone="ink" disabled={!turn.adrenaline || turn.adrUsed} sub={short ? undefined : '+1 speed'} style={{ letterSpacing: '.02em', fontSize: 11 }}>Adrena</Btn>
                  <Btn h={short ? 40 : 48} tone="ink" disabled={turn.coolLeft < 1 || !hasHeat} sub={short ? undefined : `${turn.coolLeft} left`} style={{ letterSpacing: '.02em', fontSize: 11 }}>Cool</Btn>
                  <Btn h={short ? 40 : 48} tone="red">Go</Btn>
                </div>
              )}
              {mine && step === 'slipstream' && (
                <div style={{ display: 'flex', gap: 8, marginTop: short ? 5 : 8 }}>
                  <Btn h={short ? 42 : 50} tone="gold" style={{ flex: 1.4 }} sub="two spaces, no speed">Slipstream</Btn>
                  <Btn h={short ? 42 : 50} tone="ink" style={{ flex: 1 }}>Stay</Btn>
                </div>
              )}
              {mine && step === 'discard' && (
                <Btn h={short ? 42 : 50} tone="gold" style={{ marginTop: short ? 4 : 6 }} sub={`${dis.size} set aside`}>Draw to seven</Btn>
              )}
              <div style={{ marginTop: 1 }}>
                <Label style={{ textAlign: 'center', fontSize: 9, marginTop: short ? 4 : 6, marginBottom: -2, color: C.dim }}>{mine && step === 'discard' ? 'Tap cards to set aside' : 'Your Hand'}</Label>
                <HandRow cards={p.hand} w={cw} sel={mine && step === 'discard' ? dis : new Set()} onTap={mine && step === 'discard' ? (i) => { const n = new Set(dis); if (n.has(i)) n.delete(i); else n.add(i); setDis(n) } : undefined} />
              </div>
              {!mine && <div style={{ height: 0 }} />}
            </Lectern>
          </>
        )
      }}
    </Page>
  )
}

const design: HeatDesign = { Lobby, Plan, Resolve }
export default design
