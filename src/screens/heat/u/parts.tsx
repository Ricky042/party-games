// Designs U and V: the screen pieces both layouts use (top bar, standings, pace notes, gear gate, hand, the resolve steps).
import { useState, type ReactNode } from 'react'
import type { HeatCard, HeatGear, HeatPlayer, HeatState } from '../../../types/heat'
import { cornerHeat, cornersCrossed } from '../../../utils/heat/heatTrack'
import { accelerate, boost as boostMove, cooldown, directPlay, discardAndDraw, endReact, mustAct, pickValues, reduceStress, salvage, slipstream, takeAdrenaline, trackOf } from '../../../utils/heat/heatLogic'
import { cardDef, speedChoices } from '../../../utils/heat/heatCards'
import { useLive } from '../live'
import { legalGears, legalMoves, paceNotes, standings } from '../../../utils/heat/heatView'
import { BRASS_LIT, CREAM, FD, FL, FN, FU, chipOf, eyebrowOf, short, useT, washiOf } from './theme'
import { CarIcon, CarShape, Chevrons, Dial, Flame, HeatCardFace, Panel, Plaque, Pulse, Snow, Btn, colorOf, safeTop } from './kit'
import { logLine, type Step, useResolve } from './logic'
import { heatCue } from '../sound'
import type { HeatCue } from '../../../audio/derive/heatCues'

export const ell = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const

export function TopBar({ title, sub, right, pad }: { title: string; sub: string; right: ReactNode; pad: number }) {
  const t = useT()
  return (
    <div style={{ padding: `calc(${safeTop} + 8px) ${pad}px 6px`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 'none' }}>
      <Panel className="ao-rise" style={{ padding: '5px 16px 6px 14px', borderRadius: 11 }} radius={11} line={2.5}>
        <div style={{ position: 'relative', fontFamily: FD, fontWeight: 800, fontSize: 17, lineHeight: 1.05, letterSpacing: 1.4, textTransform: 'uppercase', color: BRASS_LIT }}>{title}</div>
        <div style={{ position: 'relative', fontFamily: FL, fontWeight: 700, fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: t.eyebrow }}>{sub}</div>
      </Panel>
      {right}
    </div>
  )
}

/* ------------------------------------------------------------------ standings, pace notes */

export function Standings({ state, me }: { state: HeatState; me: string }) {
  const t = useT()
  const rows = standings(state)
  return (
    <Panel style={{ borderRadius: 13, padding: '7px 8px 6px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }} radius={13} line={3}>
      <div style={{ ...eyebrowOf(t), color: BRASS_LIT, marginBottom: 3, position: 'relative' }}>Standings</div>
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', position: 'relative' }}>
        {rows.map((r) => {
          const p = state.players[r.id], you = r.id === me
          return (
            <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '1px 5px 1px 4px', borderRadius: 7, background: you ? 'linear-gradient(90deg, rgba(251,230,162,.34), rgba(251,230,162,.08))' : 'transparent', boxShadow: you ? 'inset 0 0 0 1px rgba(251,230,162,.6)' : 'none', minHeight: 20 }}>
              <span style={{ width: 12, fontFamily: FN, fontWeight: 800, fontSize: 15, color: r.place === 1 ? t.accentLit : t.soft }}>{r.place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={17} />
              <span style={{ ...ell, flex: 1, minWidth: 0, fontWeight: 800, fontSize: 12.5, color: CREAM }}>{p.name}</span>
              <span style={{ fontFamily: FL, fontSize: 12.5, fontWeight: 700, color: t.soft, whiteSpace: 'nowrap' }}>L{r.lap} · {r.space}</span>
            </div>
          )
        })}
      </div>
    </Panel>
  )
}

export function PaceCard({ state, me, speed, shiftHeat }: { state: HeatState; me: string; speed: number; shiftHeat: number }) {
  const t = useT()
  const n = paceNotes(state, me, speed, shiftHeat)
  if (!n) return null
  return (
    <div style={{ ...washiOf(t), padding: '8px 9px', flex: '1 1 auto', position: 'relative', overflow: 'hidden' }}>
      <div style={{ ...eyebrowOf(t, 10), color: t.tag, display: 'flex', justifyContent: 'space-between', marginBottom: 4, whiteSpace: 'nowrap', letterSpacing: 1.1 }}><span>Pace notes</span><span>Lap {n.lap}/{n.laps}</span></div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <Plaque n={n.corner.limit} size={40} hot />
        <div style={{ minWidth: 0 }}>
          <div style={{ ...ell, fontFamily: FD, fontWeight: 800, fontSize: 13.5, lineHeight: 1.1, textTransform: 'uppercase' }}>{n.corner.name}</div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: t.inkSoft }}>{n.corner.away} spaces ahead</div>
        </div>
      </div>
      <div style={{ marginTop: 6, paddingTop: 5, borderTop: `1.5px dashed ${t.id === 'usa' ? 'rgba(150,100,50,.5)' : 'rgba(60,110,120,.5)'}`, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: n.spin ? t.hot : t.inkSoft }}>
        {n.spin ? 'Not enough Heat: you will spin out!' : n.crossed.length === 0 ? `Clear road at ${speed}.` : n.crossed.map((c) => (
          <div key={c.index} style={{ display: 'flex', justifyContent: 'space-between', gap: 4 }}><span>{short(c.name, 11)} ({c.limit})</span><b style={{ color: c.heat ? t.hot : '#3E7A58' }}>{c.heat ? `−${c.heat} Heat` : 'free'}</b></div>
        ))}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ gear gate */

export function GearGate({ p, gear, setGear, w, locked, compact, tourney }: { tourney?: boolean; p: HeatPlayer; gear: HeatGear; setGear: (g: HeatGear) => void; w: number; locked: boolean; compact?: boolean }) {
  const t = useT()
  const legal = legalGears(p, tourney)
  const cost = legal.find((l) => l.gear === gear)?.heat ?? 0
  const fallbackAt = !!legal.find((l) => l.gear === gear)?.fallback
  const innerW = w - 12
  const kw = innerW / 4
  const kn = Math.min(compact ? 30 : 40, kw - 3)
  return (
    <div style={{ width: w, flex: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
      {!compact && <div style={{ ...eyebrowOf(t), color: BRASS_LIT, textAlign: 'center', display: 'flex', justifyContent: 'center', gap: 6, alignItems: 'center' }}>
        <span>Gear</span>
        {cost > 0 && (fallbackAt ? <span style={{ color: '#FF9A6A' }}>shift: {gear > p.gear ? 'lose a card' : '+ flip'}</span> : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#FF9A6A' }}>shift <Flame size={10} still />−{cost}</span>)}
      </div>}
      <div data-heat="gears" data-gear={gear} style={{ position: 'relative', height: kn + 10, borderRadius: 99, background: t.tray, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.8), 0 1px 0 rgba(232,190,100,.5), 0 0 0 1px rgba(232,190,100,.25)', padding: 5 }}>
        {[0, 1, 2, 3].map((i) => i > 0 && <i key={i} style={{ position: 'absolute', top: 12, bottom: 12, left: 6 + i * kw, width: 1, background: 'rgba(232,190,100,.18)' }} />)}
        <span className="ao-knob" style={{ position: 'absolute', top: 5, left: 0, transform: `translate3d(${6 + (gear - 1) * kw + (kw - kn) / 2}px, 0, 0)`, willChange: 'transform', width: kn, height: kn, borderRadius: kn, background: 'radial-gradient(circle at 35% 28%, #FFFBE0, #FFC866 55%, #D8902A)', boxShadow: `0 0 0 2px #FBE6A2, 0 0 16px 4px rgba(${t.glowRGB},.85), 0 3px 3px rgba(0,0,0,.5)`, transition: 'transform .35s cubic-bezier(.3,1.4,.5,1)' }} />
        {([1, 2, 3, 4] as HeatGear[]).map((g) => {
          const ok = legal.find((l) => l.gear === g), on = g === gear
          return (
            <button key={g} data-heat={`gear:${g}`} disabled={!ok || locked} onClick={() => setGear(g)} aria-label={`Gear ${g}`}
              style={{ position: 'absolute', top: 5, left: 6 + (g - 1) * kw + (kw - kn) / 2, width: kn, height: kn, borderRadius: kn, border: 0, padding: 0, background: 'transparent', cursor: ok ? 'pointer' : 'default', fontFamily: FN, fontWeight: 800, fontSize: kn * 0.58, color: on ? '#3A1606' : ok ? BRASS_LIT : '#6D5A5A', textShadow: on ? '0 1px 0 rgba(255,255,255,.6)' : '0 -1px 0 rgba(0,0,0,.6)' }}>
              {g}
              {ok && ok.heat > 0 && !on && <span style={{ position: 'absolute', right: -1, top: -3, width: 12, height: 12, borderRadius: 12, background: ok.fallback ? '#B8541E' : t.hot, boxShadow: '0 0 6px rgba(255,100,50,.9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: FL, fontSize: 9, lineHeight: 1, color: '#fff' }}>{ok.fallback ? '!' : 1}</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ the hand */

export function Hand({ hand, w, maxH, selected, setPick, dimHeat, dimStress, still, overlap = 0.16 }: { hand: HeatCard[]; w: number; maxH: number; selected: number[]; setPick: (i: number) => void; dimHeat?: boolean; dimStress?: boolean; still?: boolean; overlap?: number }) {
  const n = hand.length
  const cw = Math.max(34, Math.min(76, Math.floor(w / (n - (n - 1) * overlap)), Math.floor(maxH / 1.42)))
  const mid = (n - 1) / 2
  const key = hand.join('')
  return (
    <div key={key} data-heat="hand" style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: Math.round(cw * 1.42) + 10, marginTop: -12 }}>
      {hand.map((c, i) => {
        const pos = selected.indexOf(i)
        return (
          <div key={i} data-heat={`card:${i}`} style={{ position: 'relative', marginLeft: i === 0 ? 0 : -cw * overlap, zIndex: pos >= 0 ? 30 + i : i }}>
            <HeatCardFace kind={c} w={cw} delay={i} still={still} rot={(i - mid) * 2.3} lift={Math.abs(i - mid) ** 2 * 0.9} selected={pos >= 0} order={pos + 1} dim={(dimHeat && c === 'H') || (dimStress && c === 'X')} onClick={() => setPick(i)} />
          </div>
        )
      })}
    </div>
  )
}

export const Tray = ({ children, top = 34 }: { children: ReactNode; top?: number }) => {
  const t = useT()
  return <div style={{ position: 'relative', background: t.tray, borderRadius: 14, padding: '2px 6px 0', marginTop: top, boxShadow: `inset 0 5px 10px rgba(0,0,0,.75), 0 1px 0 ${t.trayEdge}` }}>{children}</div>
}

/* ------------------------------------------------------------------ resolve: who is moving, the log */

export function NowMoving({ state, pid, pw, speedBonus }: { state: HeatState; pid: string; pw: number; speedBonus: number }) {
  const t = useT()
  const p = state.players[pid]
  const tr = trackOf(state)
  const turn = state.turn
  if (!p) return null
  const crossed = turn ? cornersCrossed(tr, turn.from, p.dist) : []
  const n = Math.max(1, p.played.length)
  const cw = Math.max(20, Math.min(44, Math.floor((pw - 22 - 3 * (n - 1)) / n)))
  const speed = (turn?.speed ?? 0) + speedBonus
  const next = paceNotes(state, pid, 0, 0)
  return (
    <div style={{ ...washiOf(t), padding: '8px 9px', flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 5, position: 'relative' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <CarIcon color={colorOf(p.seatIndex)} size={28} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ ...ell, fontFamily: FL, fontWeight: 800, fontSize: 19, lineHeight: 1, textTransform: 'uppercase' }}>{p.name}</div>
          <div style={{ ...eyebrowOf(t, 9), ...ell, letterSpacing: 1.1, color: t.tag }}>Gear {p.gear}</div>
        </div>
        <div style={{ textAlign: 'right', lineHeight: 0.85 }}>
          <div key={speed} style={{ fontFamily: FN, fontWeight: 800, fontSize: 36, color: t.tag, textShadow: "0 2px 0 rgba(255,255,255,.5)", animation: "ao-rise .4s both" }}>{speed}</div>
          <div style={{ ...eyebrowOf(t, 9), letterSpacing: 1.4, color: t.inkSoft }}>Speed</div>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 3, justifyContent: 'center', padding: '6px 0 4px', background: t.tray, borderRadius: 10, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.7)' }}>
        {p.played.map((c, i) => <div key={`${pid}${i}`} className="ao-flip" style={{ ['--i' as string]: i }}><HeatCardFace kind={c} w={cw} still /></div>)}
      </div>
      {turn && <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 14, letterSpacing: 0.5, color: t.inkSoft, display: 'flex', justifyContent: 'space-between' }}><span>Space {turn.from} → {p.dist}</span><span style={{ color: t.tag }}>{turn.boosted ? 'boosted' : ''}</span></div>}
      <div style={{ borderTop: `1.5px dashed ${t.id === 'usa' ? 'rgba(150,100,50,.5)' : 'rgba(60,110,120,.5)'}`, paddingTop: 4, fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, color: t.inkSoft, minHeight: 0, overflow: 'hidden' }}>
        {crossed.length === 0 ? (
          <span>No corner crossed.{next && <> Next: <b style={{ color: t.ink }}>{short(next.corner.name, 12)}</b> ({next.corner.limit}) in {next.corner.away}.</>}</span>
        ) : crossed.map((c) => {
          const heat = cornerHeat(c.corner, speed, turn?.limitAdj ?? 0)
          return <div key={c.index} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}><span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Plaque n={c.corner.limit} size={18} />{short(c.corner.name, 9)}</span><b style={{ color: heat ? t.hot : '#3E7A58', display: 'flex', alignItems: 'center', gap: 2 }}>{heat ? <><Flame size={10} still />−{heat}</> : 'free'}</b></div>
        })}
        {turn && turn.spun >= 0 && <div className="ao-stamp" style={{ ...eyebrowOf(t, 13), display: 'inline-block', marginTop: 3, color: t.hot, border: `2px solid ${t.hot}`, borderRadius: 5, padding: '0 6px' }}>Spun out</div>}
      </div>
    </div>
  )
}

export function Ledger({ state, maxH = 118 }: { state: HeatState; maxH?: number }) {
  const t = useT()
  const rows = state.log.filter((e) => e.r === state.round).slice(-5).reverse()
  return (
    <Panel style={{ borderRadius: 13, padding: '7px 9px', flex: 'none', maxHeight: maxH, overflow: 'hidden' }} radius={13} line={3}>
      <div style={{ ...eyebrowOf(t), color: BRASS_LIT, marginBottom: 2, position: 'relative' }}>This round</div>
      {rows.length === 0 && <div style={{ fontSize: 11.5, color: t.soft, position: 'relative' }}>Nobody has moved yet.</div>}
      {rows.map((e) => {
        const p = state.players[e.pid]
        return (
          <div key={e.n} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11.5, lineHeight: 1.4, fontWeight: 700, color: CREAM, position: 'relative' }}>
            <CarIcon color={colorOf(p?.seatIndex ?? 0)} size={11} />
            <span style={ell}><b>{short(p?.name ?? '', 7)}</b> {logLine(state, e)}</span>
          </div>
        )
      })}
    </Panel>
  )
}

/* ------------------------------------------------------------------ the resolve controls (react, slipstream, discard, waiting) */

const ReactBtn = ({ icon, title, sub, disabled, onClick, on, hook }: { icon: ReactNode; title: string; sub: string; disabled?: boolean; onClick?: () => void; on?: boolean; hook?: string }) => {
  const t = useT()
  return (
    <button disabled={disabled} onClick={onClick} data-heat={hook} className={`ao-btn${on ? ' ao-lamp' : ''}`} style={{ border: 0, borderRadius: 12, display: 'flex', alignItems: 'center', gap: 2, padding: '4px 4px', textAlign: 'left', minWidth: 0, overflow: 'hidden', minHeight: 44, cursor: disabled ? 'default' : 'pointer', fontFamily: FU, position: 'relative',
      background: disabled ? `linear-gradient(${t.lacqLit}66, ${t.lacq}aa)` : on ? 'linear-gradient(#FFF3C0, #FFC866)' : 'linear-gradient(#FBE6A2, #D4A94E 60%, #7A5A18)', color: disabled ? '#9A8E94' : '#2D1A05',
      boxShadow: disabled ? 'inset 0 2px 4px rgba(0,0,0,.45)' : `0 3px 0 ${on ? '#9A4E0E' : '#7A5A18'}, 0 7px 10px rgba(6,10,30,.45), inset 0 1.5px 0 rgba(255,255,255,.8)` }}>
      <span style={{ width: 20, display: 'flex', justifyContent: 'center', flex: 'none' }}>{icon}</span>
      <span style={{ minWidth: 0 }}>
        <span style={{ ...ell, display: 'block', fontFamily: FL, fontWeight: 800, fontSize: 15, lineHeight: 1.05, textTransform: 'uppercase', letterSpacing: 0.4 }}>{title}</span>
        <span style={{ ...ell, display: 'block', fontSize: 10.5, fontWeight: 700, lineHeight: 1.2, opacity: 0.8 }}>{sub}</span>
      </span>
    </button>
  )
}

function DraftArt() {
  const t = useT()
  return (
    <div style={{ position: 'relative', width: 64, height: 64, flex: 'none', borderRadius: 14, background: t.tray, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.7), 0 0 0 1px rgba(232,190,100,.45)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      {[0, 1, 2].map((k) => <span key={k} className="au-draft" style={{ position: 'absolute', top: 10 + k * 17, left: 8 + k * 8, width: 22 - k * 3, height: 2.5, borderRadius: 3, background: `rgba(255,225,170,${0.85 - k * 0.2})`, ['--dl' as string]: `${-k * 0.3}s` }} />)}
      <svg width="28" height="46" viewBox="-3.4 -6.4 6.8 12.8" style={{ position: 'relative', overflow: 'visible' }}><g className="ao-flash"><path d="M-3 -6.2 L0 -9 L3 -6.2" fill="none" stroke="#FFE9A8" strokeWidth=".7" /></g><g transform="translate(0 1)"><circle className="ao-puff" cx="0" cy="6" r="1.8" fill="#EAD9F0" style={{ ['--oy' as string]: '6px' }} /><circle className="ao-puff" cx="0.8" cy="6" r="1.8" fill="#EAD9F0" style={{ ['--dl' as string]: '-.5s', ['--ox' as string]: '0.8px', ['--oy' as string]: '6px' }} /></g><g transform="translate(0 1)"><CarShape color="#F7F3EA" /></g></svg>
    </div>
  )
}

/** What sits in the tray during Resolve, for the step we are on. `w` is the tray's inner width. */
export function ResolveControls({ state, rs, w, h, pad, D }: { state: HeatState; rs: ReturnType<typeof useResolve>; w: number; h: number; pad: number; D: number }) {
  const t = useT()
  const { turn, step, mine, p, mover, boosted, setBoosted, adr, setAdr, cool, setCool, discard, setDiscard, pick, setPick, bonus, heatNow, cd } = rs
  void state
  const live = useLive()
  const sp = (s: Step) => mine && step === s
  // Garage: the Speed chosen for each choice card, the cards picked from the discard pile to Salvage, the cards to Refresh
  const [vals, setVals] = useState<Record<number, number>>({})
  const [salv, setSalv] = useState<number[]>([])
  const [salvOpen, setSalvOpen] = useState(false)
  const [refr, setRefr] = useState<number[]>([])
  const stressCards = p.hand.filter((x) => x === 'X').length
  const directs = turn && sp('react') ? [...new Set(p.hand)].filter((c) => cardDef(c)?.direct && (cardDef(c)?.heat ?? 0) <= p.engine) : []
  const slipAdds = turn && sp('slipstream') && live ? [...new Set(legalMoves(state, p.id).filter((m) => m.t === 'slip' && m.yes).map((m) => (m as { add?: number }).add ?? 0))].filter((a) => a > 0).sort((a, b) => a - b) : []
  const mv = (fn: Parameters<NonNullable<typeof live>['move']>[0], sfx?: HeatCue) => { if (sfx) heatCue(sfx); if (live) void live.move(fn) }
  const mark = (x: string) => <span style={{ fontFamily: FN, fontWeight: 800, fontSize: 15 }}>{x}</span>
  return (
    <>
      {sp('pick') && turn && (
        <div style={{ position: 'relative' }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 15, textTransform: 'uppercase', letterSpacing: 0.8, color: BRASS_LIT, marginBottom: 6 }}>Choose the Speed of your upgrades</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {turn.pick.map((pi, k) => {
              const card = p.played[pi]
              const ch = speedChoices(card)
              const cur = vals[k] ?? ch[0]
              return (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <HeatCardFace kind={card} w={40} still />
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', flex: 1 }}>
                    {ch.map((v) => <button key={v} onClick={() => setVals((o) => ({ ...o, [k]: v }))} aria-label={`Speed ${v}`} style={{ width: 44, height: 44, borderRadius: 12, border: 0, fontFamily: FN, fontWeight: 800, fontSize: 20, cursor: 'pointer', color: cur === v ? '#3A1606' : BRASS_LIT, background: cur === v ? 'linear-gradient(#FFF3C0, #FFC866)' : 'rgba(255,255,255,.08)', boxShadow: cur === v ? '0 0 10px rgba(255,190,90,.7)' : 'inset 0 0 0 1px rgba(232,190,100,.35)' }}>{v}</button>)}
                  </div>
                </div>
              )
            })}
          </div>
          <div style={{ height: 8 }} />
          <Btn big tone="jade" onClick={() => mv((s) => pickValues(s, p.id, turn.pick.map((pi, k) => vals[k] ?? speedChoices(p.played[pi])[0])), 'setSpeed')} style={{ width: '100%' }}>Set Speed {turn.speed + turn.pick.reduce((a, pi, k) => a + (vals[k] ?? speedChoices(p.played[pi])[0]), 0)}</Btn>
        </div>
      )}
      {sp('react') && turn && (
        <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Dial value={turn.speed + bonus} max={20} size={D} label="SPEED" display={`${turn.speed + bonus}`} />
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <ReactBtn hook="react:boost" on={boosted || (!!live && turn.boosted)} disabled={turn.boosted || p.engine < 1} onClick={() => { heatCue('boost'); if (live) void live.move((s) => boostMove(s, p.id)); else setBoosted((b) => !b) }} icon={<Chevrons size={20} />} title="Boost" sub={turn.boosted ? 'used' : boosted ? 'on · −1 Heat' : 'costs 1 Heat'} />
            <ReactBtn hook="react:adr" on={adr} disabled={!turn.adrenaline || turn.adrUsed} onClick={() => { heatCue('adrenaline'); if (live) void live.move((s) => takeAdrenaline(s, p.id)); else setAdr((a) => !a) }} icon={<Pulse size={20} />} title="Adrenaline" sub={turn.adrenaline ? (turn.adrUsed ? 'used' : '+1 speed') : 'back cars only'} />
            <ReactBtn hook="react:cool" on={cool > 0} disabled={cd < 1 || (!!live && !p.hand.includes('H'))} onClick={() => { heatCue('cooldown', { pitch: -2 * Math.max(0, cd - 1) }); if (live) void live.move((s) => cooldown(s, p.id, 1)); else setCool((c) => (c >= cd ? 0 : c + 1)) }} icon={<Snow size={19} color={cd < 1 ? '#8A7068' : '#1E5C8C'} />} title="Cool down" sub={live ? (cd > 0 ? (p.hand.includes('H') ? `${cd} left` : 'no Heat in hand') : `none in gear ${p.gear}`) : cd > 0 ? `${cool} of ${cd} Heat` : `none in ${p.gear}th`} />
            <Btn hook="react:go" tone="jade" onClick={() => { heatCue('go'); if (live) void live.move((s) => endReact(s, p.id)) }} style={{ minHeight: 44, fontSize: 18 }}>Go <Chevrons size={19} color="#06291F" /></Btn>
          </div>
          <Dial value={heatNow} max={6} size={D} label="HEAT" display={`${heatNow}`} redTo={1} glow />
        </div>
        {(directs.length > 0 || turn.accelLeft > 0 || (turn.destress > 0 && stressCards > 0) || (turn.salvage > 0 && p.discard.length > 0)) && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {directs.map((c) => <ReactBtn key={c} onClick={() => mv((s) => directPlay(s, p.id, c), 'directPlay')} icon={mark(speedChoices(c).join('/'))} title="Direct play" sub={`${cardDef(c)?.type ?? 'upgrade'}${cardDef(c)?.heat ? ` · -${cardDef(c)?.heat} Heat` : ''}`} />)}
            {turn.accelLeft > 0 && <ReactBtn onClick={() => mv((s) => accelerate(s, p.id), 'accelerate')} icon={<Chevrons size={20} />} title="Accelerate" sub={`+${turn.plus} now, +1 per flip`} />}
            {turn.destress > 0 && stressCards > 0 && <ReactBtn onClick={() => mv((s) => reduceStress(s, p.id, Math.min(turn.destress, stressCards)), 'calm')} icon={mark('?')} title="Calm" sub={`drop ${Math.min(turn.destress, stressCards)} Stress`} />}
            {turn.salvage > 0 && p.discard.length > 0 && <ReactBtn on={salvOpen} onClick={() => { setSalvOpen((o) => !o); setSalv([]) }} icon={mark('↺')} title="Salvage" sub={`up to ${turn.salvage} from discard`} />}
          </div>
        )}
        {salvOpen && turn.salvage > 0 && (
          <div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: t.soft, marginBottom: 3 }}>Tap up to {turn.salvage} discarded cards to shuffle back into the deck.</div>
            <Tray top={4}><div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, justifyContent: 'center', maxHeight: 130, overflowY: 'auto', padding: '14px 0 4px' }}>
              {p.discard.map((c, i) => <HeatCardFace key={i} kind={c} w={34} still selected={salv.includes(i)} onClick={() => { heatCue(salv.includes(i) ? 'cardDown' : salv.length >= turn.salvage ? 'nope' : 'cardUp'); setSalv((o) => (o.includes(i) ? o.filter((x) => x !== i) : o.length >= turn.salvage ? o : [...o, i])) }} />)}
            </div></Tray>
            <div style={{ height: 6 }} />
            <Btn tone="jade" disabled={!salv.length} onClick={() => { mv((s) => salvage(s, p.id, salv.map((i) => p.discard[i])), 'salvage'); setSalvOpen(false); setSalv([]) }} style={{ width: '100%' }}>Salvage {salv.length}</Btn>
          </div>
        )}
        </div>
      )}
      {sp('slipstream') && (
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <DraftArt />
            <div>
              <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 20, lineHeight: 1, textTransform: 'uppercase', color: BRASS_LIT }}>Slipstream?</div>
              <div style={{ fontSize: 12.5, fontWeight: 700, marginTop: 3, color: t.soft, lineHeight: 1.3 }}>You are tucked in the wake of another car: 2 more spaces for free, with no extra speed.</div>
            </div>
          </div>
          {slipAdds.length > 0 && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 8 }}>
              <span style={{ ...eyebrowOf(t, 9), color: BRASS_LIT }}>With boost cards</span>
              {slipAdds.map((a) => <button key={a} onClick={() => mv((s) => slipstream(s, p.id, true, a), 'slipYes')} aria-label={`Draft ${2 + a}`} style={{ minWidth: 48, height: 44, borderRadius: 12, border: 0, cursor: 'pointer', fontFamily: FN, fontWeight: 800, fontSize: 18, color: '#06291F', background: 'linear-gradient(#A8EBCF, #3DBB92)', boxShadow: '0 3px 0 #0C4A3A' }}>+{2 + a}</button>)}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn hook="slip:yes" tone="jade" big onClick={() => { heatCue('slipYes'); if (live) void live.move((s) => slipstream(s, p.id, true)); else setPick(true) }} style={{ flex: 1, fontSize: 14.5, padding: '0 8px', letterSpacing: 0.6, whiteSpace: 'nowrap', outline: pick === true ? '2px solid #FBE6A2' : 'none' }}>Yes, draft +2</Btn>
            <Btn hook="slip:no" tone="slate" big onClick={() => { heatCue('slipNo'); if (live) void live.move((s) => slipstream(s, p.id, false)); else setPick(false) }} style={{ flex: 1, fontSize: 14.5, padding: '0 8px', letterSpacing: 0.6, whiteSpace: 'nowrap', outline: pick === false ? '2px solid #FBE6A2' : 'none' }}>No, stay</Btn>
          </div>
        </div>
      )}
      {sp('discard') && (
        <div style={{ position: 'relative' }}>
          <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 15, textTransform: 'uppercase', letterSpacing: 0.8, color: BRASS_LIT, marginBottom: 6 }}>Discard any cards, then draw to 7</div>
          <Tray><Hand hand={p.hand} w={w - pad * 2 - 30 - 8} maxH={h < 700 ? 62 : 84} selected={discard} setPick={(i) => { if (p.hand[i] === 'H' || p.hand[i] === 'X') { heatCue('nope'); return } heatCue(discard.includes(i) ? 'cardDown' : 'cardUp'); setDiscard((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i])) }} dimHeat dimStress /></Tray>
          {p.played.some((c) => cardDef(c)?.refresh && !cardDef(c)?.once) && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
              <span style={{ ...eyebrowOf(t, 9), color: BRASS_LIT, flex: 'none' }}>Refresh</span>
              <div style={{ display: 'flex', gap: 4 }}>{p.played.map((c, i) => (cardDef(c)?.refresh && !cardDef(c)?.once ? <HeatCardFace key={i} kind={c} w={32} still selected={refr.includes(i)} onClick={() => { heatCue(refr.includes(i) ? 'cardDown' : 'cardUp'); setRefr((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i])) }} /> : null))}</div>
              <span style={{ fontSize: 11, fontWeight: 700, color: t.soft, lineHeight: 1.2 }}>Tap to draw it again next turn.</span>
            </div>
          )}
          <div style={{ height: 8 }} />
          <Btn hook="draw" big onClick={() => { heatCue('draw'); if (live) void live.move((s) => discardAndDraw(s, p.id, discard.map((i) => p.hand[i]), Math.random, refr.map((i) => p.played[i]))) }} style={{ width: '100%' }}>{discard.length ? `Discard ${discard.length} and draw` : 'Keep them all and draw'}</Btn>
        </div>
      )}
      {!mine && (
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10 }}>
          <Dial value={p.engine} max={6} size={D} label="HEAT" display={`${p.engine}`} redTo={1} glow />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, textTransform: 'uppercase', color: BRASS_LIT }}>{mover ? `${mover.name} is driving` : 'The cars are moving'}</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: t.soft, marginTop: 2 }}>You react when it is your turn. You are in gear {p.gear}.</div>
          </div>
        </div>
      )}
    </>
  )
}

export const Chip = ({ children, style }: { children: ReactNode; style?: React.CSSProperties }) => {
  const t = useT()
  return <div style={{ ...chipOf(t), ...style }}>{children}</div>
}

export function StatusLine({ text }: { text: string }) {
  const t = useT()
  return <div style={{ minHeight: 16, position: 'relative', fontFamily: FL, fontWeight: 700, fontSize: 14, letterSpacing: 0.6, textAlign: 'center', color: t.id === 'usa' ? '#F6CFA0' : '#E6EEF4', margin: '5px 0 6px' }}>{text}</div>
}

export function LockedChip({ others, lockedCount }: { others: HeatState['players'][string][]; lockedCount: number }) {
  const t = useT()
  return (
    <div style={chipOf(t)}>
      {others.map((o) => <span key={o.id} style={{ position: 'relative', opacity: o.plan ? 1 : 0.4, display: 'flex', transition: 'opacity .4s' }}><CarIcon color={colorOf(o.seatIndex)} size={19} />{o.plan && <i style={{ position: 'absolute', right: -3, bottom: -2, width: 8, height: 8, borderRadius: 8, background: '#6AF0B4', boxShadow: '0 0 6px #6AF0B4' }} />}</span>)}
      <span style={{ fontFamily: FL, fontWeight: 800, fontSize: 13, letterSpacing: 0.8, marginLeft: 2, color: BRASS_LIT }}>{lockedCount}/{others.length + 1} LOCKED</span>
    </div>
  )
}

export function OrderChip({ state, moverId }: { state: HeatState; moverId: string }) {
  const t = useT()
  return (
    <div style={{ ...chipOf(t), gap: 4, padding: '4px 8px' }}>
      {state.order.map((id, i) => {
        const o = state.players[id], on = id === moverId
        return (
          <span key={id} style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '1px 5px', borderRadius: 99, background: on ? BRASS_LIT : 'transparent', opacity: i < state.turnIdx ? 0.5 : 1, color: on ? t.lacq : '#FFF6E2', boxShadow: on ? '0 0 10px rgba(255,190,90,.85)' : 'none', transition: 'background .3s' }}>
            <CarIcon color={colorOf(o.seatIndex)} size={16} />
            <span style={{ fontFamily: FL, fontWeight: 800, fontSize: 12.5 }}>{i + 1}</span>
          </span>
        )
      })}
    </div>
  )
}


/** A driver who is away and holds the race up is only shown as away: the race waits for them like any turn (nothing drives for them). */
export function AwayNote({ state }: { state: HeatState }) {
  const t = useT()
  const away = mustAct(state).filter((id) => !state.players[id].bot && state.players[id].connected === false)
  if (!away.length) return null
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {away.map((id) => (
        <div key={id} style={{ borderRadius: 12, padding: '8px 12px', display: 'flex', alignItems: 'center', gap: 8, background: 'rgba(255,170,100,.16)', boxShadow: 'inset 0 0 0 1.5px rgba(255,180,120,.7)', color: '#FFE8D0', fontFamily: FL, fontWeight: 800, fontSize: 15, letterSpacing: 0.5, textTransform: 'uppercase', textAlign: 'left' }}>
          <CarIcon color={colorOf(state.players[id].seatIndex)} size={18} />
          <span style={{ flex: 1, minWidth: 0 }}>{short(state.players[id].name, 12)} is away<span style={{ display: 'block', fontSize: 11.5, fontWeight: 700, letterSpacing: 0.3, textTransform: 'none', color: t.soft }}>The race waits for them</span></span>
        </div>
      ))}
    </div>
  )
}
