// Heat design B "Night Circuit": night-race telemetry. Near-black blue, neon track lines, sodium-orange Heat, mono numerals.
import { useMemo, useState } from 'react'
import type { HeatCard, HeatGear, HeatState } from '../../types/heat'
import { HEAT_TRACKS } from '../../data/heat/tracks'
import { HEAT_MAX_PLAYERS, trackOf } from '../../utils/heat/heatLogic'
import { legalGears, paceNotes, speedPreview, standings } from '../../utils/heat/heatView'
import { speedOf } from '../../utils/heat/heatDeck'
import { cornersCrossed } from '../../utils/heat/heatTrack'
import type { HeatDesign, HeatDesignProps } from './types'
import { CardB, Digits, K, Label, Led, NeonButton, Panel, Stage, TopBar, TrackSvg, carColor, disp, glow, mono, nameOf, useBox } from './b/kit'
import type { TrackCar } from './b/kit'

const carsOf = (st: HeatState, me: string, active?: string): TrackCar[] =>
  st.seatOrder.map((id) => st.players[id]).filter(Boolean).map((p) => ({
    id: p.id, dist: p.dist, lane: p.lane, color: carColor(p.seatIndex), me: p.id === me, active: p.id === active, label: p.id === active ? p.name : undefined,
  }))

const speedColor = (n: number) => (i: number) => (i < n * 0.45 ? K.cyan : i < n * 0.75 ? K.blue : i < n * 0.9 ? K.orange : K.red)

// ============================================================ LOBBY

function Lobby({ state, me }: HeatDesignProps) {
  const { ref, compact } = useBox()
  const [trackId, setTrackId] = useState(state.settings.track)
  const seats = Array.from({ length: HEAT_MAX_PLAYERS }, (_, i) => state.players[state.seatOrder[i]])
  const isHost = state.hostId === me
  const filled = seats.filter(Boolean).length
  const row = compact ? 36 : 44
  return (
    <Stage boxRef={ref}>
      <TopBar left="HEAT" sub="PEDAL TO THE METAL" right={<span style={{ color: K.dim, fontSize: 10, letterSpacing: '.18em' }}>NIGHT RACE</span>} />
      {/* room code as a segmented board */}
      <Panel accent={K.cyan} style={{ padding: compact ? '8px 12px' : '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flex: '0 0 auto' }}>
        <div>
          <Label>Room code</Label>
          <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
            {state.roomCode.split('').map((ch, i) => (
              <div key={i} style={{ width: compact ? 30 : 36, height: compact ? 38 : 46, borderRadius: 6, background: '#02050c', border: `1px solid ${K.cyan}66`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `inset 0 0 12px ${K.cyan}22` }}>
                <Digits v={ch} size={compact ? 22 : 28} color={K.cyan} />
              </div>
            ))}
          </div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <Label>On grid</Label>
          <Digits v={`${filled}/${HEAT_MAX_PLAYERS}`} size={compact ? 22 : 28} style={{ display: 'block', marginTop: 6 }} />
          <div style={{ fontSize: 8.5, letterSpacing: '.16em', color: K.dim, marginTop: 4 }}>{filled >= 2 ? 'READY TO RACE' : 'NEED 2 CARS'}</div>
        </div>
      </Panel>

      <Label style={{ margin: `${compact ? 8 : 12}px 2px 6px`, color: K.cyan }}>The grid · qualifying order</Label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: compact ? 4 : 6, flex: '0 0 auto' }}>
        {seats.map((p, i) => {
          const stagger = i % 2 ? 14 : 0
          const col = p ? carColor(p.seatIndex) : K.faint
          return (
            <div key={i} style={{ marginLeft: stagger, marginRight: 14 - stagger, height: row, display: 'flex', alignItems: 'center', gap: 10, padding: '0 10px', borderRadius: 8,
              background: p ? `linear-gradient(90deg, ${col}1f, rgba(8,16,36,.7) 55%)` : 'transparent', border: p ? `1px solid ${col}55` : `1px dashed ${K.faint}`, boxShadow: p ? `inset 0 0 14px ${col}10` : 'none' }}>
              <Digits v={`P${i + 1}`} size={13} color={p ? col : K.faint} style={{ width: 24 }} />
              {p ? (
                <>
                  <span style={{ width: 9, height: 9, borderRadius: 5, background: col, boxShadow: glow(col, 0.9, 9) }} />
                  <span style={{ flex: 1, fontFamily: disp, fontWeight: 800, fontSize: 15, letterSpacing: '.1em', textTransform: 'uppercase', color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                  {p.id === me && <Tag c="#fff">YOU</Tag>}
                  {p.isHost && <Tag c={K.orange}>HOST</Tag>}
                  {p.bot && <Tag c={K.violet}>{`BOT ${p.bot.toUpperCase()}`}</Tag>}
                </>
              ) : (
                <NeonButton color={K.blue} style={{ flex: 1, height: row - 12, fontSize: 11, letterSpacing: '.24em', border: `1px dashed ${K.blue}88`, boxShadow: 'none', background: 'transparent' }}>+ Add bot</NeonButton>
              )}
            </div>
          )
        })}
      </div>

      <Label style={{ margin: `${compact ? 8 : 12}px 2px 6px`, color: K.cyan }}>Circuit</Label>
      <div style={{ display: 'flex', gap: 8, flex: '1 1 0', minHeight: 0 }}>
        {(['usa', 'gb'] as const).map((id) => {
          const t = HEAT_TRACKS[id], on = id === trackId
          return (
            <button key={id} onClick={() => setTrackId(id)} style={{ flex: 1, minWidth: 0, textAlign: 'left', borderRadius: 10, overflow: 'hidden', position: 'relative', background: on ? 'rgba(14,34,72,.85)' : K.panel,
              border: `1.5px solid ${on ? K.cyan : K.edge}`, boxShadow: on ? `${glow(K.cyan, 0.45, 18)}, inset 0 0 18px ${K.cyan}22` : 'none', display: 'flex', flexDirection: 'column', alignItems: 'stretch', gap: 4, padding: '8px 10px' }}>
              <div style={{ flex: 1, minHeight: 0 }}><TrackSvg track={t} mini style={{ opacity: on ? 1 : 0.55 }} /></div>
              <div style={{ flex: '0 0 auto', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ fontFamily: disp, fontWeight: 800, fontSize: 14, letterSpacing: '.06em', color: on ? '#fff' : K.dim, textTransform: 'uppercase', lineHeight: 1.1, minWidth: 0 }}>{t.name}</div>
                <div style={{ fontSize: 9.5, color: K.dim, lineHeight: 1.45, textAlign: 'right', whiteSpace: 'nowrap' }}>
                  <b style={{ color: on ? K.cyan : K.dim }}>{t.laps}</b> LAPS<br /><b style={{ color: on ? K.orange : K.dim }}>{t.corners.length}</b> CORNERS
                </div>
              </div>
            </button>
          )
        })}
      </div>

      <div style={{ flex: '0 0 auto', marginTop: compact ? 8 : 12 }}>
        <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 7 }}>
          {[0, 1, 2, 3, 4].map((i) => <span key={i} className="nc-pulse" style={{ animationDelay: `${i * 0.12}s`, width: 18, height: 18, borderRadius: 9, background: K.red, boxShadow: glow(K.red, 0.9, 12), border: '2px solid #3a0a14' }} />)}
        </div>
        <NeonButton color={K.orange} solid disabled={!isHost || filled < 2} style={{ width: '100%', height: compact ? 44 : 54, fontSize: 17, letterSpacing: '.28em' }}>Start engines</NeonButton>
      </div>
    </Stage>
  )
}

const Tag = ({ c, children }: { c: string; children: string }) => (
  <span style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: '.12em', color: c, border: `1px solid ${c}88`, borderRadius: 4, padding: '2px 5px', whiteSpace: 'nowrap', background: `${c}12` }}>{children}</span>
)

// ============================================================ shared: standings + pace

function Standings({ st, me, tight }: { st: HeatState; me: string; tight?: boolean }) {
  const rows = standings(st)
  const lead = rows[0]?.dist ?? 0
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: tight ? 2 : 3 }}>
      {rows.map((r, i) => {
        const p = st.players[r.id], c = carColor(p.seatIndex)
        return (
          <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 6, height: tight ? 21 : 25, padding: '0 6px', borderRadius: 5, background: r.id === me ? `${c}22` : 'rgba(10,20,44,.5)', borderLeft: `3px solid ${c}`, boxShadow: r.id === me ? `inset 0 0 10px ${c}22` : 'none' }}>
            <Digits v={i + 1} size={11} color={i === 0 ? K.violet : K.dim} style={{ width: 9 }} />
            <span style={{ flex: 1, minWidth: 0, fontFamily: disp, fontWeight: 700, fontSize: 12, letterSpacing: '.08em', textTransform: 'uppercase', color: r.id === me ? '#fff' : K.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
            <span style={{ fontSize: 10.5, fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: i === 0 ? K.violet : K.green }}>{i === 0 ? `L${r.lap}·${r.space}` : `-${lead - r.dist}`}</span>
          </div>
        )
      })}
    </div>
  )
}

// ============================================================ PLAN

function Plan({ state, me }: HeatDesignProps) {
  const { ref, compact, w, h } = useBox()
  const tall = h >= 800
  const t = trackOf(state)
  const p = state.players[me]
  const gears = useMemo(() => legalGears(p), [p])
  const [gear, setGear] = useState<HeatGear>(p.plan?.gear ?? p.gear)
  const [sel, setSel] = useState<number[]>(() => {
    if (p.plan) return []
    const g = p.gear
    return p.hand.map((c, i) => ({ c, i })).filter((x) => x.c !== 'H').sort((a, b) => speedOf(b.c) - speedOf(a.c)).slice(0, g).map((x) => x.i)
  })
  const locked = !!p.plan
  const chosen = sel.map((i) => p.hand[i])
  const cost = gears.find((g) => g.gear === gear)?.heat ?? 0
  const pv = speedPreview(p, locked ? p.plan!.cards : chosen)
  const speedHi = pv.max
  const pn = paceNotes(state, me, speedHi, cost)
  const pickGear = (g: HeatGear) => { setGear(g); setSel((s) => s.slice(0, g)) }
  const toggle = (i: number) => setSel((s) => (s.includes(i) ? s.filter((x) => x !== i) : s.length < gear ? [...s, i] : s))
  const need = gear - sel.length
  const cardW = Math.floor((w - 24 - 6 * 5) / 7), cardH = compact ? 70 : Math.min(tall ? 132 : 112, Math.round(cardW * (tall ? 2.3 : 1.7)))
  const limit = pn?.corner.limit ?? 0
  const SEG = 24
  return (
    <Stage boxRef={ref}>
      <TopBar left="HEAT" sub={`${t.name.toUpperCase()} · ROUND ${state.round}`} right={<span>LAP <b style={{ color: '#fff' }}>{pn?.lap}</b>/{pn?.laps} <span style={{ color: K.dim }}>·</span> <b style={{ color: K.orange }}>{pn?.toFinish}</b> TO GO</span>} />
      <div style={{ display: 'flex', gap: 10, flex: '1 1 0', minHeight: 0 }}>
        <Panel style={{ flex: '0 0 55%', padding: 6, minHeight: 0, backgroundImage: 'linear-gradient(rgba(80,130,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(80,130,255,.07) 1px, transparent 1px)', backgroundSize: '18px 18px', }}>
          <TrackSvg track={t} cars={carsOf(state, me)} />
          <Label style={{ position: 'absolute', left: 8, top: 6, color: K.cyan, fontSize: 8 }}>{t.id.toUpperCase()} · {t.corners.length} CORNERS</Label>
        </Panel>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <Panel accent={K.orange} style={{ padding: '8px 10px', flex: '0 0 auto' }}>
            <Label color={K.orange}>Next corner</Label>
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 4 }}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: disp, fontWeight: 800, fontSize: 13, letterSpacing: '.06em', color: '#fff', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pn?.corner.name}</div>
                <div style={{ fontSize: 10, color: K.dim, marginTop: 3 }}>T-<b style={{ color: K.text }}>{pn?.corner.away}</b> sp</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 8, letterSpacing: '.18em', color: K.dim }}>LIMIT</div>
                <Digits v={limit} size={compact ? 30 : 38} color={K.orange} />
              </div>
            </div>
            <div style={{ marginTop: 6, fontSize: 10, fontWeight: 700, letterSpacing: '.06em', color: pn?.spin ? K.red : (pn?.heat ?? 0) > 0 ? K.orange : K.green }}>
              {sel.length === 0 && !locked ? 'PICK CARDS' : pn?.spin ? 'SPIN-OUT RISK' : (pn?.heat ?? 0) > 0 ? `COSTS ${pn?.heat} HEAT` : 'CLEAN LINE'}
            </div>
          </Panel>
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <Label style={{ marginBottom: 4 }}>Sector times</Label>
            <Standings st={state} me={me} tight={compact} />
            {!compact && (
              <div style={{ display: 'flex', gap: 6, marginTop: 10 }}>
                {[['Draw pile', p.deck.length, K.cyan], ['Discard', p.discard.length, K.violet]].map(([l, n, c]) => (
                  <div key={l as string} style={{ flex: 1, borderRadius: 7, padding: '6px 8px', border: `1px solid ${c}44`, background: `${c}0f` }}>
                    <Label color={c as string} style={{ fontSize: 8 }}>{l}</Label>
                    <Digits v={n} size={22} color={c as string} style={{ display: 'block', marginTop: 4 }} />
                  </div>
                ))}
              </div>
            )}
            {tall && (
              <div style={{ marginTop: 10 }}>
                <Label style={{ marginBottom: 4 }}>Telemetry feed</Label>
                {state.log.slice(-4).reverse().map((e, i) => { const l = logLine(state, e); return <div key={e.n} style={{ fontSize: 9.5, lineHeight: 1.6, opacity: 1 - i * 0.22, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><span style={{ color: K.cyan }}>{l.n}</span> <span style={{ color: K.dim }}>{l.text}</span></div> })}
              </div>
            )}
          </div>
        </div>
      </div>

      <Panel style={{ padding: compact ? '7px 9px' : '10px 10px', marginTop: 8, flex: '0 0 auto' }} accent={K.blue}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
          <div style={{ flex: '0 0 auto' }}>
            <Label style={{ marginBottom: 4 }}>Gear</Label>
            <div style={{ display: 'flex', gap: 4 }}>
              {([1, 2, 3, 4] as HeatGear[]).map((g) => {
                const lg = gears.find((x) => x.gear === g), on = g === gear
                return (
                  <button key={g} disabled={!lg || locked} onClick={() => pickGear(g)} style={{ width: compact ? 34 : 40, height: compact ? 38 : tall ? 58 : 46, borderRadius: 7, border: `1.5px solid ${on ? K.cyan : lg ? K.edge : K.faint}`, background: on ? `${K.cyan}26` : 'rgba(8,16,36,.7)', color: on ? '#fff' : lg ? K.dim : K.faint, boxShadow: on ? glow(K.cyan, 0.5, 14) : 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 0 }}>
                    <Digits v={g} size={compact ? 18 : 22} color={on ? '#fff' : lg ? K.dim : K.faint} />
                    <span style={{ fontSize: 8, marginTop: 2, fontWeight: 800, color: !lg ? K.faint : lg.heat ? K.orange : on ? K.cyan : K.faint }}>{!lg ? '—' : lg.heat ? `-${lg.heat}♨` : 'FREE'}</span>
                  </button>
                )
              })}
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                <Label color={K.orange}>Engine heat</Label>
                <span style={{ fontSize: 10, color: K.orange, fontWeight: 800 }}>{Math.max(0, p.engine - cost)}<span style={{ color: K.dim }}>/{t.heat}</span></span>
              </div>
              <Led n={t.heat} lit={Math.max(0, p.engine - cost)} color={() => K.orange} height={compact ? 9 : 12} gap={3} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                <Label>Speed</Label>
                <span style={{ fontSize: 10, color: K.dim }}>
                  {pv.stuck && (sel.length > 0 || locked) ? 'STUCK' : ''}
                  <Digits v={pv.min === pv.max ? pv.min : `${pv.min}–${pv.max}`} size={compact ? 18 : 22} color={pv.min > limit ? K.orange : K.cyan} style={{ marginLeft: 8 }} />
                </span>
              </div>
              <Led n={SEG} lit={Math.min(SEG, pv.fixed)} color={speedColor(SEG)} height={compact ? 9 : 12} gap={1.5} marker={limit - 1} />
            </div>
          </div>
        </div>
      </Panel>

      <div style={{ display: 'flex', gap: 5, justifyContent: 'center', margin: `${compact ? 14 : 20}px 0 ${compact ? 7 : 9}px`, flex: '0 0 auto' }}>
        {p.hand.map((c: HeatCard, i) => <CardB key={i} kind={c} w={cardW} h={cardH} selected={sel.includes(i)} onClick={locked ? undefined : () => toggle(i)} />)}
      </div>
      <NeonButton color={K.green} solid disabled={locked || need !== 0} style={{ width: '100%', height: compact ? 42 : 52, fontSize: 16, letterSpacing: '.3em', flex: '0 0 auto' }}>
        {locked ? 'Locked in' : need > 0 ? `Pick ${need} more` : need < 0 ? 'Too many' : 'Lock in'}
      </NeonButton>
    </Stage>
  )
}

// ============================================================ RESOLVE

const logLine = (st: HeatState, e: HeatState['log'][number]) => {
  const t = trackOf(st), n = nameOf(st, e.pid).toUpperCase()
  const m: Record<string, string> = {
    shift: 'SHIFTS GEAR', move: `MOVES ${e.v}`, stuck: 'STUCK, NO MOVE', adr: 'ADRENALINE +1', cool: `COOLS ${e.v}`, boost: `BOOST +${e.v}`,
    slip: `SLIPSTREAM +${e.v}`, corner: `${t.corners[e.c]?.name.toUpperCase() ?? 'CORNER'} -${e.v}♨`, spin: 'SPINS OUT', finish: `FINISHES P${e.v}`,
  }
  return { n, text: m[e.k] ?? e.k }
}

function Resolve({ state, me }: HeatDesignProps) {
  const { ref, compact, w } = useBox()
  const t = trackOf(state)
  const turn = state.turn
  const actor = turn ? state.players[turn.pid] : undefined
  const mine = !!turn && turn.pid === me
  const my = state.players[me]
  const [flash, setFlash] = useState<string | null>(null)
  const [drop, setDrop] = useState<number[]>([])
  const col = actor ? carColor(actor.seatIndex) : K.cyan
  const crossed = turn && actor ? cornersCrossed(t, turn.from, actor.dist).map((c) => ({ ...c, heat: Math.max(0, turn.speed - c.corner.limit) })) : []
  const SEG = 24
  const moved = actor && turn ? actor.dist - turn.from : 0
  const rows = standings(state)
  const lastLogs = state.log.slice(-3).reverse()
  const cardW = Math.min(52, Math.floor((w - 24 - 6 * 5) / 7)), cardH = compact ? 56 : 72
  const toggleDrop = (i: number) => setDrop((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i]))
  const step = turn?.step

  const reactBtn = (id: string, label: string, sub: string, color: string, ok: boolean) => (
    <NeonButton key={id} color={color} disabled={!ok} onClick={() => setFlash(id)} style={{ flex: 1, height: compact ? 44 : 54, padding: 0, fontSize: label.length > 8 ? 9.5 : 11, letterSpacing: '.02em', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, background: flash === id ? `${color}44` : undefined }}>
      <span>{label}</span><span style={{ fontSize: 8.5, letterSpacing: '.08em', opacity: 0.85, fontFamily: mono }}>{sub}</span>
    </NeonButton>
  )

  return (
    <Stage boxRef={ref}>
      <TopBar left="HEAT" sub={`${t.name.toUpperCase()} · ROUND ${state.round}`} right={<span>CAR <b style={{ color: '#fff' }}>{Math.min(state.turnIdx + 1, state.order.length)}</b>/{state.order.length}</span>} />
      {/* order rail */}
      <div style={{ display: 'flex', gap: 5, flex: '0 0 auto', marginBottom: 8 }}>
        {state.order.map((id, i) => {
          const p = state.players[id], c = carColor(p.seatIndex), now = turn?.pid === id, done = i < state.turnIdx
          return (
            <div key={id} style={{ flex: 1, minWidth: 0, height: 26, borderRadius: 6, display: 'flex', alignItems: 'center', gap: 4, padding: '0 6px', opacity: done ? 0.4 : 1, background: now ? `${c}2e` : 'rgba(8,16,36,.7)', border: `1px solid ${now ? c : K.edge}`, boxShadow: now ? glow(c, 0.5, 12) : 'none' }}>
              <span style={{ width: 6, height: 6, borderRadius: 3, background: c, flex: '0 0 auto', boxShadow: glow(c, 0.8, 6) }} />
              <span style={{ fontSize: 9.5, fontWeight: 800, letterSpacing: '.04em', color: now ? '#fff' : K.dim, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: 'uppercase' }}>{p.name}</span>
            </div>
          )
        })}
      </div>

      <div style={{ display: 'flex', gap: 10, flex: '1 1 0', minHeight: 0 }}>
        <Panel style={{ flex: '0 0 50%', padding: 6, minHeight: 0, backgroundImage: 'linear-gradient(rgba(80,130,255,.07) 1px, transparent 1px), linear-gradient(90deg, rgba(80,130,255,.07) 1px, transparent 1px)', backgroundSize: '18px 18px', }}>
          <TrackSvg track={t} cars={carsOf(state, me, turn?.pid)} />
        </Panel>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7, minHeight: 0 }}>
          {actor && turn ? (
            <Panel accent={col} style={{ padding: '8px 9px', flex: '0 0 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ minWidth: 0 }}>
                  <Label color={col}>{mine ? 'Your move' : 'Now moving'}</Label>
                  <div style={{ fontFamily: disp, fontWeight: 800, fontSize: 18, letterSpacing: '.08em', color: '#fff', textTransform: 'uppercase', textShadow: glow(col, 0.6, 12), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{actor.name}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 8, letterSpacing: '.18em', color: K.dim }}>GEAR</div>
                  <Digits v={actor.gear} size={24} color={col} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 3, margin: '7px 0 6px' }}>
                {actor.played.map((c, i) => <CardB key={i} kind={c} w={22} h={30} mini />)}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 4 }}>
                <Label>Speed</Label><Digits v={turn.speed} size={22} color={col} />
              </div>
              <Led n={SEG} lit={Math.min(SEG, turn.speed)} color={speedColor(SEG)} height={9} gap={1.5} />
              <div style={{ marginTop: 6, display: 'flex', justifyContent: 'space-between', fontSize: 9.5, color: K.dim, fontWeight: 700 }}>
                <span>MOVED <b style={{ color: K.text }}>{moved}</b></span>
                <span style={{ color: turn.paid ? K.orange : K.dim }}>HEAT PAID <b>{turn.paid}</b></span>
              </div>
            </Panel>
          ) : (
            <Panel style={{ padding: 10 }}><Label>Round complete</Label></Panel>
          )}
          {crossed.length > 0 && (
            <div style={{ flex: '0 0 auto' }}>
              <Label color={K.orange} style={{ marginBottom: 3 }}>Corner checks</Label>
              {crossed.map((c) => (
                <div key={c.index} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 21, padding: '0 6px', marginBottom: 2, borderRadius: 5, background: c.index === turn?.spun ? `${K.red}2e` : 'rgba(255,148,32,.1)', borderLeft: `3px solid ${c.index === turn?.spun ? K.red : K.orange}` }}>
                  <span style={{ flex: 1, fontSize: 10, fontWeight: 700, color: K.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textTransform: 'uppercase' }}>{c.corner.name}</span>
                  <span style={{ fontSize: 9.5, color: K.dim }}>{turn?.speed}/{c.corner.limit}</span>
                  <b style={{ fontSize: 10.5, color: c.index === turn?.spun ? K.red : c.heat ? K.orange : K.green }}>{c.index === turn?.spun ? 'SPIN' : c.heat ? `-${c.heat}♨` : 'OK'}</b>
                </div>
              ))}
            </div>
          )}
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <Label style={{ marginBottom: 3 }}>Telemetry feed</Label>
            {lastLogs.slice(0, compact ? 2 : 3).map((e, i) => {
              const l = logLine(state, e)
              return <div key={e.n} style={{ fontSize: 9.5, lineHeight: 1.55, opacity: 1 - i * 0.28, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><span style={{ color: K.cyan }}>{l.n}</span> <span style={{ color: K.dim }}>{l.text}</span></div>
            })}
            <div style={{ marginTop: 8 }}><Label style={{ marginBottom: 4 }}>Sector times</Label><Standings st={state} me={me} tight /></div>
          </div>
        </div>
      </div>

      {/* the react / slipstream / discard panel, or a waiting strip */}
      <Panel accent={mine ? K.green : K.blue} style={{ padding: compact ? '7px 8px' : '9px 10px', marginTop: 8, flex: '0 0 auto' }}>
        {!mine || !turn ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: compact ? 38 : 46 }}>
            <span className="nc-pulse" style={{ width: 10, height: 10, borderRadius: 5, background: K.blue, boxShadow: glow(K.blue, 0.9, 10) }} />
            <div><div style={{ fontFamily: disp, fontWeight: 800, fontSize: 14, letterSpacing: '.14em' }}>WAITING FOR {actor ? actor.name.toUpperCase() : 'THE ROUND'}</div>
              <div style={{ fontSize: 9, color: K.dim, letterSpacing: '.1em', marginTop: 2 }}>YOU ARE P{rows.findIndex((r) => r.id === me) + 1} · GEAR {my.gear} · HEAT {my.engine}</div></div>
          </div>
        ) : step === 'react' ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
              <Label color={K.green}>React · any order</Label>
              <span style={{ fontSize: 9.5, color: K.dim }}>HEAT <b style={{ color: K.orange }}>{my.engine}</b> · COOL <b style={{ color: K.cyan }}>{turn.coolLeft}</b></span>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {reactBtn('boost', 'Boost', turn.boosted ? 'USED' : '-1♨ · FLIP', K.orange, !turn.boosted && my.engine > 0)}
              {reactBtn('adr', 'Adrenaline', turn.adrenaline ? (turn.adrUsed ? 'USED' : '+1 SPD') : 'NOT LAST', K.violet, turn.adrenaline && !turn.adrUsed)}
              {reactBtn('cool', 'Cool', turn.coolLeft > 0 ? `${turn.coolLeft} LEFT` : 'NONE', K.cyan, turn.coolLeft > 0)}
              <NeonButton color={K.green} solid onClick={() => setFlash('go')} style={{ flex: 1.1, height: compact ? 44 : 54, padding: 0, fontSize: 16, letterSpacing: '.2em' }}>Go</NeonButton>
            </div>
          </>
        ) : step === 'slipstream' ? (
          <div>
            <Label color={K.green}>Slipstream available · +2 spaces, no speed</Label>
            <div style={{ display: 'flex', gap: 8, marginTop: 7 }}>
              <NeonButton color={K.green} solid style={{ flex: 1.4, height: compact ? 42 : 52 }}>Take the tow</NeonButton>
              <NeonButton color={K.dim} style={{ flex: 1, height: compact ? 42 : 52 }}>Stay</NeonButton>
            </div>
          </div>
        ) : (
          <div>
            <Label color={K.green}>Discard any · then draw to seven</Label>
            <div style={{ display: 'flex', gap: 5, justifyContent: 'center', margin: '12px 0 8px' }}>
              {my.hand.map((c, i) => <CardB key={i} kind={c} w={cardW} h={cardH} selected={drop.includes(i)} onClick={() => toggleDrop(i)} />)}
            </div>
            <NeonButton color={K.green} solid style={{ width: '100%', height: compact ? 40 : 48 }}>{drop.length ? `Discard ${drop.length}` : 'Keep all'}</NeonButton>
          </div>
        )}
      </Panel>
    </Stage>
  )
}

const design: HeatDesign = { Lobby, Plan, Resolve }
export default design
