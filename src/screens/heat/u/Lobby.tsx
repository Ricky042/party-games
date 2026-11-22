// Designs U and V: the lobby. The grid of six bays, the room code on a lantern-hung plaque, and two painted postcards for the
// tracks (each one its own world). The world behind switches with the chosen postcard.
import { useEffect, useRef, useState } from 'react'
import type { HeatState } from '../../../types/heat'
import { addBot, removeBot, setBotLevel, setTrack, startRace } from '../../../utils/heat/heatLogic'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import type { HeatState as HS } from '../../../types/heat'
type HeatDesignProps = { state: HS; me: string }
import { BRASS_LIT, FD, FL, THEMES, eyebrowOf, washiOf, useT, type TrackId } from './theme'
import { Btn, CarIcon, Flame, Lantern, Leaf, Panel, Root, Wordmark, colorOf, safeBottom, safeTop, useSize } from './kit'
import { Circuit } from './Circuit'
import { Pagoda } from './World'
import { shareRoom, useLive } from '../live'
import { ModesSheet, ModesStrip, anyModeReady } from './Modes'
import type { ReactNode } from 'react'
import { heatCue } from '../sound'

type Mv = (fn: (s: HS) => HS | null) => void
/** What the real lobby adds: who may change the grid, and what Leave does. In the lab every control works. */
export interface LobbyUi { canEdit: boolean; leaveLabel: string; onLeave: () => void; extra?: ReactNode }

/** A little painted scene of one of the two worlds, for the postcards. */
export function Scenelet({ id, w, h }: { id: TrackId; w: number; h: number }) {
  const usa = id === 'usa'
  const u = `sl${id}`
  return (
    <svg width={w} height={h} viewBox="0 0 200 120" preserveAspectRatio="xMidYMid slice" style={{ display: 'block', overflow: 'hidden' }}>
      <defs>
        <linearGradient id={`${u}s`} x1="0" y1="0" x2="0" y2="1">
          {usa ? <><stop offset="0" stopColor="#2A3A78" /><stop offset=".45" stopColor="#A4578F" /><stop offset=".8" stopColor="#F08C93" /><stop offset="1" stopColor="#FFC48A" /></> : <><stop offset="0" stopColor="#7FA6C8" /><stop offset=".5" stopColor="#C8D8E0" /><stop offset=".82" stopColor="#F6DCD0" /><stop offset="1" stopColor="#FFEBC4" /></>}
        </linearGradient>
      </defs>
      <rect width="200" height="120" fill={`url(#${u}s)`} />
      <circle cx={usa ? 150 : 52} cy="64" r="30" fill={usa ? 'rgba(255,200,150,.35)' : 'rgba(255,246,210,.7)'} />
      <circle cx={usa ? 150 : 52} cy="64" r="15" fill={usa ? '#FFD39A' : '#FFFBE8'} />
      <path d={usa ? 'M0 80 L28 52 L52 74 L86 40 L120 72 L150 50 L200 78 V120 H0Z' : 'M0 78 L34 56 L64 72 L104 44 L138 70 L170 54 L200 74 V120 H0Z'} fill={usa ? '#58588A' : '#9AB6C8'} opacity=".85" />
      <path d={usa ? 'M0 92 L40 70 L80 88 L130 66 L200 90 V120 H0Z' : 'M0 90 L50 72 L100 86 L150 70 L200 88 V120 H0Z'} fill={usa ? '#3D3E7C' : '#6E9C98'} />
      {usa ? (
        <g transform="translate(100 62)">
          <g fill="#D03A2A" stroke="#5A0F0A" strokeWidth=".6"><rect x="-17" y="-4" width="3.4" height="36" /><rect x="13.6" y="-4" width="3.4" height="36" /><path d="M-24 -7 Q0 -1 24 -7 L25 -12 Q0 -6 -25 -12Z" /><rect x="-18" y="2" width="36" height="3" /></g>
          <circle cx="-28" cy="26" r="9" fill="rgba(255,190,100,.35)" /><circle cx="28" cy="26" r="9" fill="rgba(255,190,100,.35)" />
          <rect x="-30" y="26" width="4" height="9" fill="#3A3A58" /><rect x="26" y="26" width="4" height="9" fill="#3A3A58" />
        </g>
      ) : (
        <g><Pagoda x={110} y={96} s={0.56} /><g fill="#46586C"><rect x="66" y="84" width="14" height="9" /><rect x="142" y="86" width="14" height="8" /></g><path d="M62 84 L73 78 L84 84Z M138 86 L149 80 L160 86Z" fill="#2A3850" /></g>
      )}
      {usa ? <path d="M0 100 Q60 88 120 100 T200 98 V120 H0Z" fill="#17303F" /> : (
        <g>{['#4C7A5A', '#86A860', '#3F6E58', '#9DB06A'].map((c, i) => <path key={i} d={`M0 ${96 + i * 8} Q50 ${90 + i * 8} 100 ${96 + i * 8} T200 ${96 + i * 8} V120 H0Z`} fill={c} />)}<path className="au-shimmer" style={{ ['--ox' as string]: '60px', ['--oy' as string]: '96px' }} d="M10 98 Q60 92 110 98" stroke="#FFE9C8" strokeOpacity=".7" strokeWidth="1.2" fill="none" /></g>
      )}
      {(usa
        ? [[24, 92, 17, '#C8321F', '#E8782A'], [172, 90, 20, '#E04A2C', '#F2B83A'], [58, 100, 12, '#E8782A', '#C8321F']]
        : [[22, 90, 20, '#F7D452', '#F2B83A'], [176, 92, 18, '#F2B83A', '#FFE58A'], [160, 102, 11, '#FFE58A', '#F7D452']]
      ).map(([x, y, r, c1, c2], i) => usa ? (
        <g key={i}><rect x={+x - 1.5} y={+y} width="3" height={+r * 0.9} fill="#2A1418" /><circle cx={x as number} cy={+y - +r * 0.3} r={+r} fill="#5A1818" /><circle cx={+x - +r * 0.4} cy={+y - +r * 0.2} r={+r * 0.65} fill={c1 as string} /><circle cx={+x + +r * 0.4} cy={+y - +r * 0.3} r={+r * 0.65} fill={c2 as string} /></g>
      ) : (
        <g key={i}><rect x={+x - 1.5} y={+y} width="3" height={+r * 0.9} fill="#6B5A48" /><ellipse cx={x as number} cy={+y - +r * 0.3} rx={+r * 0.8} ry={+r * 1.1} fill="#B07F1E" /><ellipse cx={+x - +r * 0.25} cy={+y - +r * 0.3} rx={+r * 0.5} ry={+r * 0.8} fill={c1 as string} /><ellipse cx={+x + +r * 0.3} cy={+y - +r * 0.4} rx={+r * 0.5} ry={+r * 0.8} fill={c2 as string} /></g>
      ))}
      <rect y="86" width="200" height="14" fill={usa ? 'rgba(246,196,214,.22)' : 'rgba(232,242,250,.5)'} className="au-tick" />
    </svg>
  )
}

function Bay({ i, p, me, small, tileH, cycle, mv, canEdit, entered }: { entered: boolean; i: number; p: HeatState['players'][string] | null; me: string; small: boolean; tileH: number; cycle: (id: string) => void; mv: Mv; canEdit: boolean }) {
  const t = useT()
  const stag = i % 2 === 1 ? (small ? 8 : 14) : 0
  if (!p) return (
    <button disabled={!canEdit} data-sfx="botIn" onClick={() => mv((s) => addBot(s, 'medium'))} className={entered ? 'ao-pop' : 'ao-rise'} style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, borderRadius: 11, border: '2px dashed rgba(232,190,100,.6)', background: 'rgba(232,190,100,.07)', color: '#F4D8A2', fontFamily: FD, fontWeight: 700, fontSize: 13, letterSpacing: 1, textTransform: 'uppercase', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, cursor: canEdit ? 'pointer' : 'default', opacity: canEdit ? 1 : 0.6 }}>
      <span style={{ fontSize: 22, lineHeight: 1 }}>{canEdit ? '+' : ''}</span> {canEdit ? 'Add a bot' : 'Open seat'}
    </button>
  )
  const you = p.id === me
  const lv = p.bot === 'hard' ? 3 : p.bot === 'medium' ? 2 : 1
  return (
    <div className={entered ? 'ao-pop' : 'ao-rise'} style={{ ['--i' as string]: i + 3, marginTop: stag, height: tileH, position: 'relative' }}>
      <div style={{ ...washiOf(t), height: '100%', borderRadius: 11, padding: '0 8px 0 6px', display: 'flex', alignItems: 'center', gap: 7, position: 'relative', boxShadow: you ? `0 0 0 2.5px ${BRASS_LIT}, 0 0 16px rgba(${t.glowRGB},.65), 0 3px 0 #8A5E10` : '0 3px 0 rgba(40,50,60,.5), 0 6px 10px rgba(6,10,30,.35)' }}>
        <span style={{ position: 'absolute', top: 2, right: 8, fontFamily: FL, fontWeight: 800, fontSize: 11, color: t.inkSoft }}>P{i + 1}</span>
        <span style={{ width: 5, alignSelf: 'stretch', margin: '6px 0', borderRadius: 3, background: colorOf(p.seatIndex) }} />
        <CarIcon color={colorOf(p.seatIndex)} size={small ? 30 : 36} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontFamily: FL, fontWeight: 800, fontSize: 19, lineHeight: 1.05, textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
          {p.bot ? (
            <button disabled={!canEdit} data-sfx="botLevel" onClick={() => cycle(p.id)} style={{ border: 0, background: 'none', padding: 0, display: 'flex', alignItems: 'center', gap: 4, cursor: canEdit ? 'pointer' : 'default', fontFamily: FL, fontWeight: 800, fontSize: 12.5, letterSpacing: 1, color: t.inkSoft, textTransform: 'uppercase' }}>
              Bot {[1, 2, 3].map((k) => <i key={k} style={{ width: 7, height: 9, borderRadius: 2, transform: 'skewX(-14deg)', background: k <= lv ? (lv === 3 ? t.hot : lv === 2 ? '#E8982A' : '#5C8A55') : 'rgba(60,70,80,.22)' }} />)}
              <span style={{ color: lv === 3 ? t.hot : t.inkSoft }}>{p.bot}</span>
            </button>
          ) : <div style={{ fontFamily: FL, fontWeight: 800, fontSize: 12.5, letterSpacing: 1, textTransform: 'uppercase', color: t.inkSoft }}>{p.isHost ? 'Host' : 'Driver'}{you ? ' · you' : ''}{p.connected === false ? ' · away' : ''}</div>}
        </div>
        {p.bot && canEdit && <button aria-label="Remove bot" data-sfx="botOut" onClick={() => mv((s) => removeBot(s, p.id))} style={{ border: 0, width: 44, height: 44, margin: -12, borderRadius: 44, background: 'transparent', padding: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 'none' }}><span style={{ width: 20, height: 20, borderRadius: 20, background: 'rgba(60,70,80,.16)', color: t.inkSoft, fontWeight: 800, fontSize: 12, lineHeight: '20px' }}>×</span></button>}
      </div>
    </div>
  )
}

/** How tall the title zone is: the title sits lower than the top edge so the lantern and the room code are never clipped, and the world's horizon sits under it. */
const lobbyDrop = (h: number) => (h < 720 ? 10 : 22)
const lobbyZone = (h: number) => Math.round(Math.max(h < 720 ? 106 : 150, Math.min(200, h * 0.2))) + lobbyDrop(h) + 14

function LobbyBody({ st, mv, me, w, h, ui }: { st: HeatState; mv: Mv; me: string; w: number; h: number; ui: LobbyUi }) {
  const [copied, setCopied] = useState(false)
  const [modesOpen, setModesOpen] = useState(false)
  const t = useT()
  const small = h < 720
  const pad = w < 400 ? 12 : 16
  const ids = st.seatOrder
  const slots = Array.from({ length: 6 }, (_, i) => ids[i] ?? null)
  const cycle = (id: string) => { const lv = st.players[id].bot; if (lv) mv((s) => setBotLevel(s, id, lv === 'easy' ? 'medium' : lv === 'medium' ? 'hard' : 'easy')) }
  const rowRef = useRef<HTMLDivElement>(null)
  // the postcards rise in once; after that a pick must not replay it (ao-lamp's animation replaced ao-rise, so the card that lost the lamp rose again, slowly)
  const [entered, setEntered] = useState(false)
  useEffect(() => { const timer = window.setTimeout(() => setEntered(true), 1600); return () => window.clearTimeout(timer) }, [])
  const wordRef = useRef<HTMLDivElement>(null)
  const word = useSize(wordRef)
  const row = useSize(rowRef)
  const cardW = Math.floor((w - pad * 2 - 8) / 2)
  const tileH = small ? 38 : 56
  const zone = lobbyZone(h)
  const artH = Math.max(36, row.h - (small ? 40 : 46))
  // the room code is sized to the room left beside the wordmark, so the plaque never runs past the edge of the phone
  const plaqueMax = Math.max(120, w - pad * 2 - 10 - word.w)
  const codeFs = Math.max(15, Math.min(small ? 26 : 32, Math.floor((plaqueMax - (small ? 28 : 32)) / (Math.max(4, st.roomCode.length) * 0.86))))
  const mapH = Math.max(34, Math.min(artH - 8, 74))
  return (
    <div style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column', padding: `calc(${safeTop} + ${small ? 8 : 14}px) ${pad}px calc(${safeBottom} + 6px)`, gap: small ? 8 : 11 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, flex: 'none', height: zone - (small ? 8 : 14) - 8 - 14, position: 'relative' }}>
        <div ref={wordRef} className="ao-fade" key={st.settings.track} style={{ marginTop: lobbyDrop(h), flex: 'none' }}><Wordmark small={small} /></div>
        <Panel className="ao-rise" onClick={() => { void shareRoom(st.roomCode).then((c) => { if (c) { heatCue('copy'); setCopied(true); window.setTimeout(() => setCopied(false), 2000) } }) }} style={{ cursor: 'pointer', ['--i' as string]: 1, textAlign: 'center', padding: small ? '6px 14px 6px' : '8px 16px 8px', borderRadius: 10, marginTop: (small ? 10 : 16) + lobbyDrop(h), minWidth: 0, maxWidth: plaqueMax, boxSizing: 'border-box' } as React.CSSProperties} radius={10} line={2.5}>
          <Lantern size={18} cord={10} hue={t.id === 'usa' ? undefined : '#F2C04A'} style={{ left: 4, top: small ? -26 : -30 }} />
          <div style={{ position: 'relative', ...eyebrowOf(t, 10) }}>Room code</div>
          <div style={{ position: 'relative', fontFamily: FD, fontWeight: 800, fontSize: codeFs, letterSpacing: Math.round(codeFs * 0.15), paddingLeft: Math.round(codeFs * 0.15), lineHeight: 1.05, color: BRASS_LIT, whiteSpace: 'nowrap' }}>{st.roomCode}</div>
          <div style={{ position: 'relative', fontFamily: FL, fontSize: 11, fontWeight: 700, color: '#8FE0BE' }}>{copied ? 'link copied' : 'tap to share'}</div>
        </Panel>
        {ui.extra && <div style={{ position: 'absolute', right: 0, top: (small ? 10 : 16) + lobbyDrop(h) + (small ? 78 : 92) }}>{ui.extra}</div>}
      </div>

      <Panel className="ao-rise" style={{ ['--i' as string]: 2, flex: 'none', borderRadius: 18, padding: small ? '8px 10px 10px' : '10px 12px 13px' } as React.CSSProperties} radius={18} line={4} studs>
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: small ? 5 : 8 }}>
          <span style={{ ...eyebrowOf(t, 14), color: BRASS_LIT }}>The grid</span>
          <span style={{ fontFamily: FL, fontWeight: 700, fontSize: 13, letterSpacing: 1, color: t.soft }}>{ids.length} of 6 cars</span>
        </div>
        {anyModeReady() && <ModesStrip m={st.settings.modules} small={small} onOpen={() => setModesOpen(true)} />}
        <div style={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', columnGap: 8, rowGap: small ? 5 : 8 }}>
          {slots.map((id, i) => <Bay key={i} i={i} p={id ? st.players[id] : null} me={me} small={small} tileH={tileH} cycle={cycle} mv={mv} canEdit={ui.canEdit} entered={entered} />)}
        </div>
      </Panel>

      <div ref={rowRef} style={{ flex: 1, minHeight: 0, display: 'flex', gap: 8, alignItems: 'stretch' }}>
        {row.h > 0 && (['usa', 'gb'] as const).map((id, k) => {
          const tr = HEAT_TRACKS[id], on = st.settings.track === id, th = THEMES[id]
          return (
            <button key={id} disabled={!ui.canEdit} data-sfx="trackPick" onClick={() => mv((s) => setTrack(s, id))} className={`${entered ? '' : 'ao-rise'}${on ? ' ao-lamp' : ''}`} style={{ ['--i' as string]: k + 9, ...washiOf(th), flex: 1, minWidth: 0, padding: 4, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'stretch', cursor: ui.canEdit ? 'pointer' : 'default', position: 'relative', border: 0, transform: on ? 'translateY(-3px)' : 'none', filter: on ? 'none' : 'saturate(.7) brightness(.88)', transition: 'transform .25s, filter .25s' }}>
              <div style={{ position: 'relative', flex: 1, minHeight: 0, borderRadius: 9, overflow: 'hidden', boxShadow: `0 0 0 1.5px ${th.lacqDeep}`, display: 'flex', justifyContent: 'center' }}>
                <div style={{ position: 'absolute', inset: 0 }}><Scenelet id={id} w={cardW - 8} h={artH} /></div>
                <div style={{ position: 'absolute', right: 5, bottom: 4, borderRadius: 7, overflow: 'hidden', lineHeight: 0, boxShadow: '0 0 0 1.5px rgba(255,246,226,.85), 0 3px 6px rgba(0,0,0,.4)' }}><Circuit state={st} w={mapH * 0.74} h={mapH} trackId={id} showCars={false} minimal /></div>
                {on && <span className="au-seal" style={{ position: 'absolute', left: 6, top: 6, background: '#C8321F', color: '#FFF6E2', borderRadius: 6, fontFamily: FD, fontWeight: 800, fontSize: 10, padding: '2px 7px', letterSpacing: 1.4, boxShadow: '0 0 0 1.5px #FBE6A2' }}>CHOSEN</span>}
              </div>
              <div style={{ textAlign: 'center', flex: 'none', paddingBottom: 1 }}>
                <div style={{ fontFamily: FD, fontWeight: 800, fontSize: 14, lineHeight: 1, textTransform: 'uppercase', color: th.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}><Leaf kind={id === 'usa' ? 'maple' : 'ginkgo'} color={id === 'usa' ? '#D8452B' : '#E0A52A'} size={13} />{th.name}</div>
                <div style={{ fontFamily: FL, fontWeight: 700, fontSize: 12.5, letterSpacing: 0.8, color: th.inkSoft }}>{w < 400 ? id.toUpperCase() : tr.name} · {tr.laps} laps · {tr.corners.length} corners</div>
              </div>
            </button>
          )
        })}
      </div>

      <div className="ao-rise" style={{ ['--i' as string]: 11, flex: 'none' } as React.CSSProperties}>
        {ui.canEdit
          ? <Btn big disabled={ids.length < 2} sfx="startRace" onClick={() => mv((s) => startRace(s))} style={{ width: '100%' }}><Flame size={22} /> {ids.length < 2 ? 'Needs two cars' : 'Lights out: start'}</Btn>
          : <div style={{ ...washiOf(t), borderRadius: 16, minHeight: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontFamily: FD, fontWeight: 800, fontSize: 14, letterSpacing: 1, textTransform: 'uppercase' }}><i className="au-await" style={{ width: 9, height: 9, borderRadius: '50%', background: t.tag }} />Waiting for the host to start</div>}
      </div>
      <div style={{ flex: 'none', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, minHeight: 28 }}>
        <button onClick={ui.onLeave} style={{ border: 0, cursor: 'pointer', background: 'rgba(0,0,0,.35)', color: '#FFE8D0', borderRadius: 99, padding: '5px 16px', fontFamily: FL, fontWeight: 800, fontSize: 13.5, letterSpacing: 1, textTransform: 'uppercase', boxShadow: 'inset 0 0 0 1px rgba(232,190,100,.5)' }}>{ui.leaveLabel}</button>
      </div>
      {modesOpen && <ModesSheet st={st} mv={mv} canEdit={ui.canEdit} w={w} h={h} onClose={() => setModesOpen(false)} />}
    </div>
  )
}

export function Lobby({ state, me, ui }: HeatDesignProps & { ui?: LobbyUi }) {
  const live = useLive()
  const [local, setSt] = useState(state)
  const [prevT, setPrevT] = useState(state.settings.track)
  if (prevT !== state.settings.track) { setPrevT(state.settings.track); setSt(state) }
  // a track pick shows at once (the room's write may take a moment to come back), and is dropped if it never lands
  const [pending, setPending] = useState<TrackId | null>(null)
  const shown = live ? state : local
  const st = pending && pending !== shown.settings.track ? { ...shown, settings: { ...shown.settings, track: pending } } : shown
  useEffect(() => {
    if (!pending) return
    if (pending === shown.settings.track) { setPending(null); return }
    const timer = window.setTimeout(() => setPending(null), 2500)
    return () => window.clearTimeout(timer)
  }, [pending, shown.settings.track])
  const mv: Mv = (fn) => {
    const probe = fn(shown)
    if (probe && probe.settings.track !== shown.settings.track) setPending(probe.settings.track)
    if (live) void live.move(fn); else { const n = fn(local); if (n) setSt(n) }
  }
  const base: LobbyUi = ui ?? { canEdit: true, leaveLabel: 'Leave the room', onLeave: () => {} }
  const u: LobbyUi = live ? { ...base, onLeave: live.onLeave } : base
  const ref = useRef<HTMLDivElement>(null)
  const { h } = useSize(ref)
  const probe = useRef<HTMLDivElement>(null)
  const sat = useSize(probe).h
  const zone = lobbyZone(h)
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0 }}>
      <div ref={probe} aria-hidden style={{ position: "absolute", left: 0, top: 0, width: 1, height: safeTop, pointerEvents: "none" }} />
      <Root track={st.settings.track} hzPx={zone - 6 + sat} dim={0.5} crossfade>
        {(s) => <LobbyBody st={st} mv={mv} me={me} w={s.w} h={s.h} ui={u} />}
      </Root>
    </div>
  )
}
