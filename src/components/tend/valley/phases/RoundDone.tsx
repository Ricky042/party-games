// Tend "Valley Road": the "Round N done" sheet (SPEC.md group 7 screen 5). Once you finish the round it rises over the
// stage: who has finished (a green tick, which pops as a seat finishes) and who is still working, then the host's Next
// round once everyone is done (or a line saying the host turns the round). Without the table's seats (the lab, or an
// older caller) it shows the count alone.
import { useEffect, useRef } from 'react'
import { seatColor } from '../../../../utils/tend/tendPhases'
import { an } from '../motion'
import { FAMILY, VR } from '../palette'
import { bigBtn, SOFT } from './PhaseFrame'
import type { TendSeatView } from './Scoring'

export function RoundDoneBody({ seats, doneCount, seatCount, amHost, allDone, nextLabel, onNext }: {
  seats?: TendSeatView[]; doneCount: number; seatCount: number; amHost: boolean; allDone: boolean; nextLabel: string; onNext: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const was = useRef<Set<string>>(new Set((seats ?? []).filter((s) => s.done).map((s) => s.id)))
  useEffect(() => {
    const now = (seats ?? []).filter((s) => s.done).map((s) => s.id)
    now.filter((id) => !was.current.has(id)).forEach((id) => {
      an(box.current?.querySelector(`[data-tick="${id}"]`), [{ transform: 'scale(.4)' }, { transform: 'scale(1.3)' }, { transform: 'none' }], 320, 0, 'land')
    })
    was.current = new Set(now)
  }, [seats])
  const waiting = seatCount - doneCount
  return (
    <div ref={box} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.3 }}>
        {allDone ? 'Everyone has finished.' : `Done ${doneCount}/${seatCount} · waiting for ${waiting} ${waiting === 1 ? 'player' : 'players'}.`}
      </div>
      {seats?.map((s, i) => (
        <div key={s.id} style={{ height: 48, display: 'flex', alignItems: 'center', gap: 10, borderBottom: '1.5px solid rgba(35,32,47,.14)' }}>
          <i aria-hidden style={{ width: 26, height: 26, borderRadius: '50%', background: seatColor(i), border: `2px solid ${VR.ink}`, boxSizing: 'border-box', flex: 'none' }} />
          <span style={{ flex: 1, minWidth: 0, fontWeight: 800, fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.name}{s.you ? ' (you)' : ''}{s.host ? ' · host' : ''}</span>
          {s.done
            ? <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, fontSize: 13, color: '#2E6B1F' }}>
              <i data-tick={s.id} aria-hidden style={{ width: 22, height: 22, borderRadius: 11, background: FAMILY.farm, border: `1.5px solid ${VR.ink}`, display: 'grid', placeItems: 'center', fontStyle: 'normal', fontSize: 13, color: VR.ink }}>✓</i>finished
            </span>
            : <span style={{ fontWeight: 700, fontSize: 13, color: SOFT }}>still working</span>}
        </div>
      ))}
      <div style={{ marginTop: 12 }}>
        {amHost
          ? <button type="button" data-tend="next" disabled={!allDone} onClick={onNext} style={bigBtn('gold', !allDone)}>{allDone ? nextLabel : `${nextLabel} · waiting for ${waiting}`}</button>
          : <div style={{ fontSize: 13, fontWeight: 700, color: SOFT }}>{allDone ? 'The host turns the round.' : 'The round turns when everyone has finished.'}</div>}
      </div>
    </div>
  )
}
