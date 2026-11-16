import { useState } from 'react'
import type { HeatDesignProps } from '../types'
import type { HeatTrackId } from '../../../types/heat'
import { HEAT_TRACKS } from '../../../data/heat/tracks'
import { C, F, Btn, Cap, Chequer, Page, Roundel, TrackMap, livOf } from './kit'

const LEVEL: Record<string, string> = { easy: 'EASY', medium: 'MEDIUM', hard: 'HARD' }

export default function Lobby({ state, me }: HeatDesignProps) {
  const [track, setTrack] = useState<HeatTrackId>(state.settings.track)
  const [extra, setExtra] = useState(0)
  const cars = state.seatOrder.map((id) => state.players[id])
  const seats = Math.min(6, Math.max(cars.length + extra, cars.length))
  const total = seats
  return (
    <Page>
      {({ compact, tight }) => (
        <>
          <Chequer h={12} />
          {/* masthead */}
          <div style={{ padding: compact ? '6px 16px 0' : '12px 16px 0', position: 'relative', flex: 'none' }}>
            <div className="ga-disp" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, letterSpacing: '.2em', opacity: 0.75 }}>
              <span>OFFICIAL PROGRAMME</span><span>GRAND PRIX · 1966</span>
            </div>
            <div style={{ position: 'relative', lineHeight: 0.84, marginTop: compact ? 0 : 2 }}>
              <div className="ga-disp" style={{ fontSize: compact ? 66 : tight ? 84 : 96, fontWeight: 900, color: C.red, letterSpacing: '-.01em', textShadow: `3px 3px 0 ${C.blue}, 4px 4px 0 ${C.ink}`, transform: 'skewX(-4deg)', transformOrigin: 'left bottom' }}>HEAT</div>
              <div style={{ position: 'absolute', right: 0, top: compact ? 6 : 12, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                {[64, 46, 30].map((w, i) => <div key={i} style={{ width: w, height: 5, background: i === 1 ? C.blue : C.ink, borderRadius: 3, transform: 'skewX(-24deg)' }} />)}
              </div>
            </div>
            <div className="ga-disp" style={{ fontSize: compact ? 19 : 23, fontWeight: 900, letterSpacing: '.18em', marginTop: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span>PEDAL TO THE METAL</span><span style={{ flex: 1, height: 3, background: C.ink }} />
            </div>
          </div>

          {/* pit board */}
          <div style={{ flex: 'none', display: 'flex', alignItems: 'stretch', gap: 10, padding: compact ? '8px 16px 0' : '14px 16px 0' }}>
            <div style={{ flex: 1, position: 'relative', background: C.ink, borderRadius: 8, padding: compact ? '5px 10px 6px' : '8px 12px 10px', boxShadow: `0 4px 0 ${C.red}`, border: `2px solid ${C.ink}` }}>
              <div style={{ position: 'absolute', inset: 4, border: `1.5px solid ${C.cream}`, borderRadius: 5, opacity: 0.55, pointerEvents: 'none' }} />
              <div className="ga-disp" style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '.28em', color: C.cream, opacity: 0.8, display: 'flex', justifyContent: 'space-between' }}><span>PIT BOARD</span><span>ROOM</span></div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: compact ? 5 : 8, marginTop: 2 }}>
                {state.roomCode.split('').map((ch, i) => (
                  <div key={i} className="ga-disp" style={{ width: compact ? 40 : 50, height: compact ? 46 : 62, background: C.cream, color: C.ink, borderRadius: 4, display: 'grid', placeItems: 'center', fontSize: compact ? 42 : 56, fontWeight: 900, lineHeight: 1, boxShadow: `0 3px 0 ${C.blue}` }}>{ch}</div>
                ))}
              </div>
            </div>
            <div style={{ width: tight ? 72 : 82, flex: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <Btn kind="cream" style={{ flex: 1, fontSize: 16, padding: 0 }}>COPY</Btn>
              <Btn kind="cream" style={{ flex: 1, fontSize: 16, padding: 0 }}>SHARE</Btn>
            </div>
          </div>

          {/* the grid */}
          <div style={{ padding: compact ? '10px 16px 0' : '16px 16px 0', flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <div className="ga-disp" style={{ fontSize: 22, fontWeight: 900, letterSpacing: '.06em' }}>THE GRID</div>
              <Cap>{cars.length} OF 6 ON THE LINE</Cap>
            </div>
            <div style={{ flex: 1, minHeight: 0, marginTop: 4, background: '#2a2620', borderRadius: 8, border: `2px solid ${C.ink}`, boxShadow: `0 4px 0 ${C.ink}`, padding: compact ? '8px 8px 12px' : '12px 10px 18px', display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'repeat(3, 1fr)', columnGap: 10, rowGap: 6, position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, borderLeft: `2px dashed ${C.cream}`, opacity: 0.35 }} />
              {Array.from({ length: 6 }).map((_, i) => {
                const p = cars[i]
                const right = i % 2 === 1
                const st = { transform: right ? 'translateY(10%)' : undefined, position: 'relative' as const, minHeight: 0 }
                if (!p) {
                  const open = i < total
                  return (
                    <button key={i} onClick={() => setExtra((x) => x + 1)} className="ga-btn" style={{ ...st, border: `2px dashed ${C.cream}`, borderRadius: 6, color: C.cream, opacity: open ? 1 : 0.55, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'rgba(248,241,222,.06)' }}>
                      <span className="ga-disp" style={{ fontSize: 28, fontWeight: 900, lineHeight: 1, color: C.cream, border: `2px solid ${C.cream}`, borderRadius: '50%', width: 30, height: 30, display: 'grid', placeItems: 'center', paddingBottom: 3 }}>+</span>
                      <span className="ga-disp" style={{ fontSize: 17, fontWeight: 800, letterSpacing: '.08em' }}>ADD BOT</span>
                      <span className="ga-disp" style={{ position: 'absolute', left: 6, top: 2, fontSize: 11, opacity: 0.7, letterSpacing: '.1em' }}>P{i + 1}</span>
                    </button>
                  )
                }
                const l = livOf(p)
                const you = p.id === me
                return (
                  <div key={p.id} style={{ ...st, border: `2px solid ${you ? C.red : C.cream}`, background: you ? 'rgba(200,40,30,.28)' : 'rgba(248,241,222,.08)', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 8, padding: '0 8px', color: C.cream }}>
                    <span className="ga-disp" style={{ position: 'absolute', left: 6, top: 1, fontSize: 10.5, opacity: 0.7, letterSpacing: '.1em' }}>{i === 0 ? 'POLE' : `P${i + 1}`}</span>
                    <Roundel liv={l} size={compact ? 32 : 40} ring={you} />
                    <div style={{ minWidth: 0, flex: 1, paddingTop: 7 }}>
                      <div className="ga-disp" style={{ fontSize: compact ? 18 : 21, fontWeight: 800, lineHeight: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name}</div>
                      <div className="ga-disp" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.12em', marginTop: 2, color: p.bot ? C.blue : p.isHost ? '#f0c24a' : C.cream, opacity: 0.95 }}>
                        {p.bot ? `BOT · ${LEVEL[p.bot]}` : you ? (p.isHost ? 'YOU · HOST' : 'YOU') : p.isHost ? 'HOST' : 'DRIVER'}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* circuit */}
          <div style={{ padding: compact ? '10px 16px 0' : '16px 16px 0', flex: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <div className="ga-disp" style={{ fontSize: 22, fontWeight: 900, letterSpacing: '.06em' }}>THE CIRCUIT</div>
              <Cap>TAP TO CHOOSE</Cap>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 4 }}>
              {(['usa', 'gb'] as HeatTrackId[]).map((id) => {
                const t = HEAT_TRACKS[id]
                const on = track === id
                return (
                  <button key={id} onClick={() => setTrack(id)} className="ga-btn" style={{ position: 'relative', display: 'flex', gap: 6, alignItems: 'center', textAlign: 'left', background: on ? C.cream : C.paper2, border: `2.5px solid ${C.ink}`, borderRadius: 8, padding: compact ? '4px 6px' : '6px 8px', boxShadow: on ? `0 4px 0 ${C.red}, 0 0 0 2px ${C.red}` : `0 3px 0 ${C.ink}`, opacity: on ? 1 : 0.8 }}>
                    <div style={{ width: compact ? 48 : 60, height: compact ? 58 : 80, flex: 'none' }}>
                      <TrackMap state={state} track={t} me={me} mini />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="ga-disp" style={{ fontSize: compact ? 17 : 20, fontWeight: 900, lineHeight: 1 }}>{t.name}</div>
                      <div className="ga-disp" style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '.06em', marginTop: 3, lineHeight: 1.25, opacity: 0.85 }}>{t.laps} LAPS<br />{t.corners.length} CORNERS</div>
                    </div>
                    {on && <div className="ga-disp" style={{ position: 'absolute', right: -4, top: -9, background: C.red, color: C.cream, fontSize: 11, padding: '1px 6px', letterSpacing: '.1em', transform: 'rotate(6deg)', border: `1.5px solid ${C.ink}` }}>SET</div>}
                  </button>
                )
              })}
            </div>
          </div>

          {/* start */}
          <div style={{ padding: compact ? '10px 16px 8px' : '16px 16px 14px', flex: 'none', display: 'flex', gap: 10, alignItems: 'stretch' }}>
            <Btn style={{ flex: 1, height: compact ? 50 : 62, fontSize: compact ? 26 : 32, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
              <span style={{ display: 'flex', gap: 4 }}>{Array.from({ length: 4 }).map((_, i) => <span key={i} style={{ width: 9, height: 9, borderRadius: '50%', background: C.cream, boxShadow: `inset 0 0 0 1.5px ${C.ink}`, opacity: 0.9 }} />)}</span>
              <span style={{ whiteSpace: 'nowrap' }}>START RACE</span>
              <span style={{ fontFamily: F.disp, fontSize: 14, opacity: 0.85, whiteSpace: 'nowrap' }}>{cars.length} CARS</span>
            </Btn>
          </div>
        </>
      )}
    </Page>
  )
}
