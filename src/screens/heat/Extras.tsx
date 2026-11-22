// Heat design W, "Autumn Touge: the full set": design V's world, kit and sheet, plus every screen V did not draw: the starting lights,
// the menu and rules sheet, a lap banner, the spin-out stamp, you-finished-and-watching, locked-in-and-
// waiting (with an away driver), and the results podium. Joining and creating a room is Home's job, so there is no join screen here. Lobby, Plan and Resolve are V's own. Each extra screen runs on a real
// engine state (samples.ts). All scenery and kit are shared with U and V (./u/).
import type { ComponentType } from 'react'
import type { HeatDesign, HeatDesignProps } from '../heatDesigns/types'
import { paceNotes } from '../../utils/heat/heatView'
import { standings } from '../../utils/heat/heatView'
import { clearPlan, mustAct, playAgain, startRace, trackOf } from '../../utils/heat/heatLogic'
import { shareRoom, useLive } from './live'
import { useEffect, useState } from 'react'
import { fadeScene } from '../../audio/engine'
import { duckBed } from '../../audio/packs/heatBed'
import { heatAuto, heatCue, sawRace } from './sound'
import { HeatSoundSheet } from './SoundSheet'
import { BRASS_LIT, CREAM, FD, FL, FN, THEMES, ThemeCtx, chipOf, eyebrowOf, hashParam, lacquerOf, ord, short, useT, washiOf } from './u/theme'
import { Btn, CarIcon, Flame, HeatCardFace, Leaf, Root, colorOf, safeBottom, safeTop } from './u/kit'
import { AwayNote, ell } from './u/parts'
import { RaceChip, modeChips, raceNotes } from './u/Modes'
import { Floating, LogList, MapLayer, Note, RULES, SheetShell, Stage, StandingsList, StandingsRow, TOP_ROW } from './u/sheet'
import './u/w.css'
import V from './PlanResolve'
import { endedSample, spinSample, startSample, waitingSample, watchingSample } from '../heatDesigns/samples'

const padOf = (w: number) => (w < 400 ? 10 : 14)
const ink = (t: { id: string }) => (t.id === 'usa' ? '#F6CFA0' : '#E6EEF4')

/** A little chip row under the standings, like V's "R3 Plan". */
function Chips({ children, st, pad }: { children: React.ReactNode; st: number; pad: number }) {
  return <div style={{ position: 'absolute', left: pad, top: st + 8 + TOP_ROW + 6, display: 'flex', gap: 6 }}>{children}</div>
}
function Chip({ children }: { children: React.ReactNode }) {
  const t = useT()
  return <span style={{ ...chipOf(t), gap: 5, padding: '4px 10px', fontFamily: FL, fontWeight: 800, fontSize: 13, letterSpacing: 0.6, whiteSpace: 'nowrap' }}>{children}</span>
}

/* ------------------------------------------------------------------ race start lights */

function Gantry({ lit, anim, small }: { lit: number; anim: boolean; small?: boolean }) {
  const t = useT()
  const lamp = small ? 34 : 42
  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ ...lacquerOf(t), borderRadius: 22, padding: small ? '9px 14px 8px' : '12px 18px 10px', display: 'flex', gap: small ? 9 : 12, boxShadow: `0 6px 0 ${t.lacqDeep}, 0 18px 30px rgba(3,10,30,.6), inset 0 1.5px 0 rgba(255,255,255,.3), inset 0 0 0 2px rgba(232,190,100,.7)` }}>
        {[0, 1, 2, 3, 4].map((k) => (
          <span key={k} className={anim ? 'au-lampseq' : undefined} style={{ ['--k' as string]: k, width: lamp, height: lamp, borderRadius: '50%', boxShadow: k < lit ? '0 0 14px 4px rgba(255,80,50,.85), inset 0 1px 2px rgba(255,255,255,.6)' : 'inset 0 2px 5px rgba(0,0,0,.7)', background: anim || k < lit ? 'radial-gradient(circle at 35% 30%, #FFB4A0, #F0402A 45%, #A81608 100%)' : 'radial-gradient(circle at 35% 30%, #5A3A3A, #2A1414 70%)', border: '2px solid #1C0709' } as React.CSSProperties} />
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', width: 190 }}>{[0, 1].map((k) => <i key={k} style={{ width: 7, height: small ? 14 : 22, background: `linear-gradient(90deg, ${t.lacqDeep}, ${t.lacqLit}, ${t.lacqDeep})` }} />)}</div>
    </div>
  )
}

export function LightsBody({ state, me, w, h, st, sb, play }: HeatDesignProps & { w: number; h: number; st: number; sb: number; play?: boolean }) {
  const t = useT()
  const tr = trackOf(state)
  const anim = play ?? hashParam('anim') === '1'
  const lit = Math.max(0, Math.min(5, +(hashParam('lamps') ?? 5)))
  const pad = padOf(w)
  const sheetH = sb + 150
  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 12 : 28)
  const slot = Math.max(0, state.seatOrder.indexOf(me)) + 1
  const small = h < 720
  const gTop = mapTop + (small ? 28 : 4) // below the chip row, which the lamps used to cover at 375 wide
  const lampsH = small ? 90 : 122
  const stat = (k: string, v: string) => (
    <div style={{ ...chipOf(t), flex: 1, flexDirection: 'column', gap: 0, padding: '7px 6px', borderRadius: 14 }}>
      <span style={{ ...eyebrowOf(t, 8.5), color: t.eyebrow }}>{k}</span>
      <b style={{ fontFamily: FN, fontSize: 20, lineHeight: 1.1 }}>{v}</b>
    </div>
  )
  return (
    <>
      <MapLayer state={state} me={me} w={w} top={gTop + lampsH} h={Math.max(100, h - sheetH - gTop - lampsH - 8)} nextCorner={0} />
      <StandingsRow state={state} me={me} pad={pad} st={st} />
      <Chips st={st} pad={pad}><Chip>Race start</Chip><Chip>{tr.laps} laps</Chip><RaceChip state={state} compact={w < 400} /></Chips>
      <div style={{ position: 'absolute', left: 0, right: 0, top: gTop, display: 'flex', justifyContent: 'center' }}><Gantry lit={lit} anim={anim} small={small} /></div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: gTop + (small ? 76 : 90), textAlign: 'center', pointerEvents: 'none' }}>
        {anim ? <div className="au-go" style={{ fontFamily: FD, fontWeight: 800, fontSize: 54, letterSpacing: 4, color: '#FFF1C8', textShadow: '0 4px 0 #8A2A1A, 0 0 24px rgba(255,150,90,.9)' }}>GO!</div>
          : <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 15, letterSpacing: 3, textTransform: 'uppercase', color: '#FFF1C8', textShadow: '0 2px 6px rgba(0,0,0,.8)' }}>{lit >= 5 ? 'Lights out and away we go' : 'Wait for it'}</div>}
      </div>
      <SheetShell h={sheetH} pad={pad}>
        <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>{stat('Grid', `P${slot}`)}{stat('Laps', `${tr.laps}`)}{stat('Corners', `${tr.corners.length}`)}{stat('Heat', '6')}</div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', fontFamily: FL, fontWeight: 700, fontSize: 15, letterSpacing: 0.6, color: ink(t), paddingBottom: sb }}>Round 1 opens when the lights go out. Your hand is dealt.</div>
      </SheetShell>
    </>
  )
}
export const Lights = (p: HeatDesignProps & { play?: boolean }) => <Stage track={p.state.settings.track}>{(s) => <LightsBody {...p} {...s} />}</Stage>

/* ------------------------------------------------------------------ menu and rules sheet */

export interface MenuUi { onClose: () => void }
function MenuBody({ state, me, w, h, st, sb, ui }: HeatDesignProps & { w: number; h: number; st: number; sb: number; ui?: MenuUi }) {
  const t = useT()
  const live = useLive()
  const pad = padOf(w)
  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 12 : 28)
  const [open, setOpen] = useState<string>(hashParam('open') ?? '')
  const [copied, setCopied] = useState(false)
  const [sound, setSound] = useState(false)
  const row = (label: string, sub: string, key: string, danger?: boolean, go?: () => void) => (
    <button key={key} data-sfx={go ? undefined : 'chip'} onClick={() => (go ? go() : setOpen(open === key ? '' : key))} style={{ flex: 'none', minHeight: h < 720 ? 48 : 56, border: 0, textAlign: 'left', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 14, background: open === key ? 'rgba(251,230,162,.14)' : 'rgba(255,255,255,.06)', boxShadow: `inset 0 0 0 1px ${open === key ? 'rgba(251,230,162,.6)' : 'rgba(232,190,100,.25)'}`, color: CREAM }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 14, letterSpacing: 1, textTransform: 'uppercase', color: danger ? '#FF9A7A' : CREAM }}>{label}</div>
        <div style={{ fontFamily: FL, fontWeight: 600, fontSize: 13, color: t.soft }}>{sub}</div>
      </div>
      {!go && <span style={{ fontFamily: FN, fontSize: 20, color: BRASS_LIT }}>{open === key ? '–' : '+'}</span>}
    </button>
  )
  const sheetH = Math.min(h - st - (h < 720 ? 40 : 70), 560)
  return (
    <>
      <MapLayer state={state} me={me} w={w} top={mapTop} h={Math.max(140, h * 0.5)} nextCorner={paceNotes(state, me)?.corner.index} />
      <StandingsRow state={state} me={me} pad={pad} st={st} menu={false} />
      <div className="au-scrim" onClick={() => { heatCue('sheetOut'); ui?.onClose() }} style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(4,8,24,.55), rgba(4,8,24,.82))' }} />
      <div className="au-menuup" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: sheetH }}>
        <SheetShell h={sheetH} pad={pad}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 }}>
            <div style={{ ...eyebrowOf(t, 15), color: BRASS_LIT }}>Menu</div>
            <span style={{ ...chipOf(t), padding: '3px 12px', fontFamily: FD, fontWeight: 800, fontSize: 14, letterSpacing: 4, color: BRASS_LIT }}>{state.roomCode}</span>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7, paddingBottom: 28 }}>
            {row('Standings', 'Places, Heat, gear and gaps', 'standings')}
            {open === 'standings' && <div style={{ flex: 'none', background: 'rgba(0,0,0,.28)', borderRadius: 12, padding: '6px 10px', boxShadow: 'inset 0 2px 6px rgba(0,0,0,.4)' }}><StandingsList state={state} me={me} /></div>}
            {row('Log', 'What the cars have done', 'log')}
            {open === 'log' && <div style={{ flex: 'none', background: 'rgba(0,0,0,.28)', borderRadius: 12, padding: '6px 10px', boxShadow: 'inset 0 2px 6px rgba(0,0,0,.4)' }}><LogList state={state} /></div>}
            {row('How to play', 'The rules, in five short cards', 'rules')}
            {open === 'rules' && <div style={{ flex: 'none', background: 'rgba(0,0,0,.28)', borderRadius: 12, padding: '6px 10px', boxShadow: 'inset 0 2px 6px rgba(0,0,0,.4)' }}>{RULES.map(([k, x]) => <div key={k} style={{ fontSize: 12.5, lineHeight: 1.4, fontWeight: 600, padding: '4px 0' }}><b style={{ color: BRASS_LIT }}>{k}.</b> {x}</div>)}</div>}
            {modeChips(state.settings.modules).length > 0 && row('Modes in this race', modeChips(state.settings.modules).join(' · '), 'modes')}
            {open === 'modes' && <div style={{ flex: 'none', background: 'rgba(0,0,0,.28)', borderRadius: 12, padding: '6px 10px', boxShadow: 'inset 0 2px 6px rgba(0,0,0,.4)', fontSize: 12.5, lineHeight: 1.4, fontWeight: 600 }}>{modeChips(state.settings.modules).filter((c) => c !== 'Weather' && c !== 'Road').map((c) => <div key={c} style={{ padding: '3px 0' }}><b style={{ color: BRASS_LIT }}>{c}</b></div>)}{raceNotes(state).map((l, i) => <div key={i} style={{ padding: '2px 0', fontWeight: 600 }}>{l}</div>)}{state.race && <div style={{ padding: '3px 0', opacity: 0.7, fontSize: 11.5 }}>The weather and road token tables are provisional.</div>}</div>}
            {row('Share the room', copied ? 'Link copied' : 'Send the code to a friend', 'share', false, () => { void shareRoom(state.roomCode).then((c) => { if (c) { heatCue('copy'); setCopied(true); window.setTimeout(() => setCopied(false), 2000) } }) })}
            {row('Sound', 'Volume, the race sounds and the crowd', 'sound', false, () => { heatCue('sheetIn'); setSound(true) })}
            {row(live?.leaveLabel ?? 'Leave the race', live?.amHost ? 'Closes the room for everyone' : 'Your seat stays; the host can drive your car', 'leave', true, () => live?.onLeave())}
          </div>
          <Btn big sfx="sheetOut" onClick={ui?.onClose} style={{ width: '100%', marginBottom: sb + 10, flex: 'none' }}>Back to the race</Btn>
        </SheetShell>
      </div>
      {sound && <HeatSoundSheet isHostOrSolo={!live || live.runsRoom} onClose={() => setSound(false)} />}
    </>
  )
}
export const Menu = (p: HeatDesignProps & { ui?: MenuUi }) => <Stage track={p.state.settings.track}>{(s) => <MenuBody {...p} {...s} />}</Stage>

/* ------------------------------------------------------------------ overlays on V's screens: lap banner, spin-out stamp */

function Over({ track, children }: { track: 'usa' | 'gb'; children: React.ReactNode }) {
  return <ThemeCtx.Provider value={THEMES[track]}><div className="ao au" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>{children}</div></ThemeCtx.Provider>
}

export function LapOverlay({ state, me, lapNo }: HeatDesignProps & { lapNo?: number }) {
  const t = THEMES[state.settings.track]
  const n = paceNotes(state, me)
  const lap = lapNo ?? Math.min((n?.laps ?? 2), (n?.lap ?? 1) + (hashParam('lap') ? +(hashParam('lap') as string) - (n?.lap ?? 1) : 0))
  const last = lap === (n?.laps ?? 2)
  return (
    <Over track={state.settings.track}>
      <div className="au-banner" style={{ position: 'absolute', left: 0, right: 0, top: '34%', height: 92, ...lacquerOf(t), borderRadius: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, boxShadow: `0 0 0 2px rgba(232,190,100,.85), 0 18px 40px rgba(3,10,30,.7)` }}>
        <Leaf kind={t.leafKinds[0]} color={t.accentLit} size={40} />
        <div style={{ textAlign: 'center' }}>
          <div style={{ ...eyebrowOf(t, 12), color: t.eyebrow }}>{last ? 'Final lap' : 'Lap complete'}</div>
          <div style={{ fontFamily: FN, fontWeight: 800, fontSize: 44, lineHeight: 1, color: BRASS_LIT }}>Lap {lap} <span style={{ fontSize: 20, color: CREAM }}>of {n?.laps ?? 2}</span></div>
        </div>
        <Leaf kind={t.leafKinds[0]} color={t.accentLit} size={40} />
      </div>
    </Over>
  )
}

export function SpinOverlay({ state, spin }: HeatDesignProps & { spin?: { pid: string; corner: number } }) {
  const t = THEMES[state.settings.track]
  const tr = trackOf(state)
  const turn = state.turn
  const who = spin ? state.players[spin.pid] : turn ? state.players[turn.pid] : undefined
  const cIdx = spin ? spin.corner : turn ? turn.spun : -1
  const corner = cIdx >= 0 ? tr.corners[cIdx] : undefined
  return (
    <Over track={state.settings.track}>
      <div className="au-scrim" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(70% 38% at 50% 34%, rgba(20,4,8,.7), transparent 75%)' }} />
      <div className="au-shake" style={{ position: 'absolute', left: 0, right: 0, top: '22%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div className="ao-stamp" style={{ ['--r' as string]: '-9deg', border: `5px solid ${t.hot}`, borderRadius: 14, padding: '6px 20px 4px', background: 'rgba(255,246,226,.94)', color: t.hot, fontFamily: FD, fontWeight: 800, fontSize: 46, letterSpacing: 4, textShadow: '0 1px 0 rgba(255,255,255,.7)', boxShadow: `0 0 0 2px ${t.hot}, 0 10px 24px rgba(0,0,0,.55)`, outline: `2px dashed ${t.hot}`, outlineOffset: -11 } as React.CSSProperties}>SPUN OUT</div>
        <div className="ao-rise" style={{ ['--i' as string]: 4, ...chipOf(t), padding: '6px 14px', gap: 8, fontFamily: FL, fontWeight: 800, fontSize: 15, letterSpacing: 0.6 }}>
          {who && <CarIcon color={colorOf(who.seatIndex)} size={20} />}<span>{who?.name ?? 'A car'}{corner ? ` at ${corner.name}` : ''}</span>
        </div>
        <div className="ao-rise" style={{ ['--i' as string]: 5, fontFamily: FL, fontWeight: 700, fontSize: 14.5, letterSpacing: 0.4, color: '#FFE8D0', textShadow: '0 2px 5px rgba(0,0,0,.9)' }}>Back before the line · Stress in the hand · 1st gear</div>
      </div>
    </Over>
  )
}

function over(Base: ComponentType<HeatDesignProps>, Layer: ComponentType<HeatDesignProps>): ComponentType<HeatDesignProps> {
  return function Composite(p) { return <div style={{ position: 'absolute', inset: 0 }}><Base {...p} /><Layer {...p} /></div> }
}

/* ------------------------------------------------------------------ you finished, watching */

export function WatchingBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
  const t = useT()
  const pad = padOf(w)
  const mine = state.players[me]
  const left = standings(state).filter((r) => !r.finished).length
  const sheetH = sb + 128 + (mustAct(state).some((id) => !state.players[id].bot && state.players[id].connected === false) ? 62 : 0)
  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 12 : 28)
  const hh = Math.max(60, h - sheetH - mapTop - 70)
  return (
    <>
      <MapLayer state={state} me={me} w={w} top={mapTop} h={hh} activeId={state.turn?.pid} />
      <StandingsRow state={state} me={me} pad={pad} st={st} activeId={state.turn?.pid} />
      <Chips st={st} pad={pad}><Chip><span style={{ fontFamily: FN, color: t.accentLit }}>R{state.round}</span>Watching</Chip><Chip>{left} still racing</Chip></Chips>
      <Floating sheetH={sheetH} pad={pad}>
        <Note>
          <span style={{ width: 40, height: 40, borderRadius: '50%', flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', background: `linear-gradient(${BRASS_LIT}, #D4A94E)`, boxShadow: '0 0 0 2px #7A5A18, 0 3px 6px rgba(0,0,0,.4)', fontFamily: FN, fontWeight: 800, fontSize: 20, color: '#3A1A02' }}>{mine.rank}</span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ ...eyebrowOf(t, 8.5), color: t.tag }}>Across the line</div>
            <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 16, lineHeight: 1.1, textTransform: 'uppercase' }}>You finished {ord(mine.rank)}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: t.inkSoft }}>{mine.engine} Heat left in your engine</div>
          </div>
        </Note>
      </Floating>
      <SheetShell h={sheetH} pad={pad}>
        <div style={{ flex: 'none', height: 128 - 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, textAlign: 'center', fontFamily: FL, fontWeight: 700, fontSize: 16, letterSpacing: 0.5, color: ink(t) }}>
          <i className="au-await" style={{ width: 9, height: 9, borderRadius: '50%', background: t.accentLit }} />Nothing to plan. Watch the others finish.
        </div>
        <AwayNote state={state} />
      </SheetShell>
    </>
  )
}
const Watching = (p: HeatDesignProps) => <Stage track={p.state.settings.track}>{(s) => <WatchingBody {...p} {...s} />}</Stage>

/* ------------------------------------------------------------------ locked in, waiting */

export function WaitingBody({ state, me, w, h, st, sb }: HeatDesignProps & { w: number; h: number; st: number; sb: number }) {
  const t = useT()
  const live = useLive()
  const pad = padOf(w)
  const mine = state.players[me]
  const plan = mine.plan
  const others = state.seatOrder.filter((id) => id !== me).map((id) => state.players[id])
  const done = others.filter((p) => p.plan).length + 1
  const wait = others.filter((p) => !p.plan)
  const hasAway = others.some((p) => !p.bot && !p.plan && p.connected === false)
  const sheetH = sb + 286 + (others.length > 3 ? 30 : 0) + (hasAway ? 62 : 0)
  const mapTop = st + 8 + TOP_ROW + 6 + (h < 720 ? 12 : 28)
  const cw = Math.min(54, Math.floor((w - pad * 2) / 5 - 6))
  return (
    <>
      <MapLayer state={state} me={me} w={w} top={mapTop} h={Math.max(100, h - sheetH - mapTop - (h < 720 ? 46 : 76))} nextCorner={paceNotes(state, me)?.corner.index} />
      <StandingsRow state={state} me={me} pad={pad} st={st} />
      <Chips st={st} pad={pad}><Chip><span style={{ fontFamily: FN, color: t.accentLit }}>R{state.round}</span>Plan</Chip><Chip>{done}/{others.length + 1} locked</Chip><RaceChip state={state} compact={w < 400} /></Chips>
      <Floating sheetH={sheetH} pad={pad}>
        <Note>
          <i className="au-await" style={{ width: 12, height: 12, borderRadius: '50%', background: t.tag, flex: 'none' }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ ...eyebrowOf(t, 8.5), color: t.tag }}>Waiting for</div>
            <div style={{ ...ell, fontFamily: FD, fontWeight: 800, fontSize: 15, lineHeight: 1.15, textTransform: 'uppercase' }}>{wait.length ? wait.map((p) => short(p.name, 9)).join(', ') : 'the reveal'}</div>
          </div>
        </Note>
      </Floating>
      <SheetShell h={sheetH} pad={pad}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 2 }}>
          <span style={{ ...eyebrowOf(t, 12), color: BRASS_LIT }}>Locked in · gear {plan?.gear ?? mine.gear}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontFamily: FN, fontWeight: 800, fontSize: 16 }}><Flame size={13} />{mine.engine}</span>
        </div>
        <div style={{ display: 'flex', gap: 5, justifyContent: 'center', padding: '8px 0', margin: '6px 0', background: t.tray, borderRadius: 12, boxShadow: 'inset 0 3px 7px rgba(0,0,0,.6)' }}>
          {(plan?.cards ?? []).map((c, i) => <HeatCardFace key={i} kind={c} w={cw} still />)}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
          {others.map((p) => (
            <span key={p.id} style={{ ...chipOf(t), padding: '4px 9px', gap: 5, fontFamily: FL, fontWeight: 800, fontSize: 13, opacity: p.connected ? 1 : 0.75 }}>
              <CarIcon color={colorOf(p.seatIndex)} size={14} />{short(p.name, 8)}
              {!p.connected ? <b style={{ color: '#FFB48A' }}>away</b> : p.plan ? <b style={{ color: '#8FE0BE' }}>locked</b> : <b className="au-await" style={{ color: BRASS_LIT }}>…</b>}
            </span>
          ))}
        </div>
        <div style={{ flex: 1 }} />
        <AwayNote state={state} />
        <Btn big tone="slate" sfx="unlock" onClick={() => { void live?.move((s) => clearPlan(s, me)) }} style={{ width: '100%', margin: `8px 0 ${sb + 14}px`, flex: 'none' }}>Locked in · tap to change</Btn>
      </SheetShell>
    </>
  )
}
const Waiting = (p: HeatDesignProps) => <Stage track={p.state.settings.track}>{(s) => <WaitingBody {...p} {...s} />}</Stage>

/* ------------------------------------------------------------------ results podium */

export function Podium({ state, me }: HeatDesignProps) {
  return (
    <Root track={state.settings.track} hzPx={190} dim={0.5}>
      {({ w, h }) => <PodiumBody state={state} me={me} w={w} h={h} />}
    </Root>
  )
}
function PodiumBody({ state, me, w, h }: HeatDesignProps & { w: number; h: number }) {
  const t = useT()
  const live = useLive()
  const small = h < 720
  const pad = w < 400 ? 12 : 16
  const tr = trackOf(state)
  const order = state.podium.filter((id) => state.players[id])
  const roundOf = (id: string) => state.log.find((e) => e.k === 'finish' && e.pid === id)?.r
  const top = [order[1], order[0], order[2]].filter(Boolean) as string[]
  const rest = order.slice(3)
  const hts: Record<number, number> = { 1: small ? 92 : 128, 2: small ? 70 : 98, 3: small ? 54 : 78 }
  const confetti = Array.from({ length: 14 }, (_, i) => i)
  // the podium's music: only for a phone that watched the race (never a reload into the results); the crowd steps back under it
  const place = order.indexOf(me)
  useEffect(() => {
    if (!live || !sawRace.has(state.roomCode)) return
    const name = place === 0 ? 'podiumWin' : place === 1 || place === 2 ? 'podiumPlace' : 'podiumOut'
    if (!heatAuto(name, `podium:${state.roomCode}:${state.round}`)) return
    duckBed(0.4, 1)
    const back = window.setTimeout(() => duckBed(1, 2), 6000)
    return () => { window.clearTimeout(back); duckBed(1, 0.5); fadeScene(0.6) }
  }, [live, state.roomCode, state.round, place])
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 8 : 16}px) ${pad}px calc(${safeBottom} + 12px)`, gap: small ? 8 : 12, position: 'relative' }}>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
        {confetti.map((i) => <i key={i} className="au-confetti" style={{ left: `${(i * 37) % 100}%`, top: 0, width: 9, height: 13, borderRadius: 3, background: t.leaves[i % t.leaves.length], ['--cx' as string]: `${(i % 2 ? 1 : -1) * (14 + (i * 7) % 40)}px`, ['--cy' as string]: `${h * 0.8}px`, ['--d' as string]: `${3.4 + (i % 4) * 0.5}s`, ['--dl' as string]: `${(i % 5) * 0.35}s` } as React.CSSProperties} />)}
      </div>
      <div className="ao-rise" style={{ flex: 'none', textAlign: 'center' }}>
        <div style={{ ...eyebrowOf(t, 12), color: t.eyebrow }}>Race over · {tr.name} · {tr.laps} laps</div>
        <div style={{ fontFamily: FD, fontWeight: 800, fontSize: small ? 26 : 31, letterSpacing: 2, whiteSpace: 'nowrap', color: '#FFF1C8', textShadow: t.id === 'usa' ? '0 3px 0 #8A2A1A, 0 0 18px rgba(255,150,90,.8)' : '0 3px 0 #14405A, 0 0 16px rgba(255,235,170,.8)', lineHeight: 1.05 }}>CHEQUERED FLAG</div>
      </div>
      <div style={{ flex: 'none', display: 'flex', alignItems: 'flex-end', gap: 8, justifyContent: 'center', marginTop: small ? 0 : 6 }}>
        {top.map((id, idx) => {
          const p = state.players[id]
          const place = state.podium.indexOf(id) + 1
          const k = place === 1 ? 2 : place === 2 ? 1 : 0
          const you = id === me
          return (
            <div key={id} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div className="au-pop" style={{ ['--k' as string]: k, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, marginBottom: 4 }}>
                {place === 1 && <Leaf kind={t.leafKinds[0]} color={BRASS_LIT} size={22} />}
                <CarIcon color={colorOf(p.seatIndex)} size={place === 1 ? (small ? 44 : 56) : (small ? 36 : 44)} />
                <div style={{ ...ell, maxWidth: '100%', fontFamily: FL, fontWeight: 800, fontSize: place === 1 ? 21 : 18, textTransform: 'uppercase', lineHeight: 1.05, color: you ? BRASS_LIT : CREAM, textShadow: '0 2px 4px rgba(0,0,0,.7)' }}>{p.name}{you ? ' (you)' : ''}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 3, fontFamily: FN, fontWeight: 800, fontSize: 14, color: '#FFD9A0' }}><Flame size={12} still />{p.engine} left</div>
              </div>
              <div className="au-plinth" style={{ ['--k' as string]: k, ...lacquerOf(t), width: '100%', height: hts[place], borderRadius: '12px 12px 0 0', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 6, boxShadow: `0 0 0 2px ${place === 1 ? BRASS_LIT : 'rgba(232,190,100,.6)'}, 0 12px 22px rgba(3,10,30,.55), inset 0 1.5px 0 rgba(255,255,255,.3)` }}>
                <span style={{ fontFamily: FN, fontWeight: 800, fontSize: place === 1 ? 50 : 38, lineHeight: 1, color: place === 1 ? BRASS_LIT : '#E8B9A0' }}>{place}</span>
              </div>
              <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 12.5, color: '#FFE8D0', marginTop: 3 }}>{roundOf(id) ? `Round ${roundOf(id)}` : ''}</div>
              <span style={{ display: 'none' }}>{idx}</span>
            </div>
          )
        })}
      </div>
      <div style={{ ...washiOf(t), flex: 'none', padding: '4px 10px', display: 'flex', flexDirection: 'column' }}>
        {rest.map((id) => {
          const p = state.players[id]
          const place = state.podium.indexOf(id) + 1
          return (
            <div key={id} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '6px 2px', borderTop: place > 4 ? '1px solid rgba(60,50,30,.18)' : 'none' }}>
              <span style={{ fontFamily: FN, fontWeight: 800, fontSize: 22, width: 24, color: t.accent }}>{place}</span>
              <CarIcon color={colorOf(p.seatIndex)} size={24} />
              <span style={{ ...ell, flex: 1, fontFamily: FL, fontWeight: 800, fontSize: 19, textTransform: 'uppercase' }}>{p.name}{id === me ? ' (you)' : ''}</span>
              <span style={{ fontFamily: FL, fontWeight: 700, fontSize: 14, color: t.inkSoft }}>{roundOf(id) ? `Round ${roundOf(id)}` : ''}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontFamily: FN, fontWeight: 800, fontSize: 16 }}><Flame size={12} still />{p.engine}</span>
            </div>
          )
        })}
      </div>
      <div style={{ flex: 1 }} />
      <div className="ao-rise" style={{ ['--i' as string]: 12, flex: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {(live?.runsRoom || !live) ? <>
          <Btn big sfx="raceAgain" onClick={() => { void live?.move((s) => { const l = playAgain(s); return l ? startRace(l) : null }) }} style={{ width: '100%' }}><Flame size={20} /> Race again</Btn>
          <Btn tone="lacquer" sfx="toLobby" onClick={() => { void live?.move((s) => playAgain(s)) }} style={{ width: '100%' }}>Back to the lobby</Btn>
        </> : <div style={{ textAlign: 'center', fontFamily: FL, fontWeight: 700, fontSize: 15, letterSpacing: 0.6, color: '#FFE8D0' }}>Waiting for the host to start another race</div>}
        {live && <button onClick={live.onLeave} style={{ border: 0, background: 'none', cursor: 'pointer', color: '#FFE8D0', fontFamily: FL, fontWeight: 800, fontSize: 13.5, letterSpacing: 1, textTransform: 'uppercase', textDecoration: 'underline', padding: 2 }}>{live.leaveLabel}</button>}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ the set */

const extras: NonNullable<HeatDesign['extras']> = {
  lights: { label: 'Start lights', state: () => startSample(), C: Lights },
  menu: { label: 'Menu + rules', state: () => watchingSampleOrPlan(), C: Menu },
  lap: { label: 'Lap banner', state: () => watchingSampleOrPlan(), C: over(V.Plan, LapOverlay) },
  spin: { label: 'Spin out', state: () => spinSample(), C: over(V.Resolve, SpinOverlay) },
  waiting: { label: 'Locked in', state: () => waitingSample(), C: Waiting },
  watching: { label: 'Finished: watching', state: () => watchingSample(), C: Watching },
  podium: { label: 'Results podium', state: () => endedSample(), C: Podium },
}
function watchingSampleOrPlan() { return waitingSample() }

const design: HeatDesign = { Lobby: V.Lobby, Plan: V.Plan, Resolve: V.Resolve, extras }
export default design
