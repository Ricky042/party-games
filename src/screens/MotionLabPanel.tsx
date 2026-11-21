// The panel over a motion lab's real screen, and the table under it: pick a situation, tap ▶ and its steps play through
// the real rules engine, from either seat, nothing saved. Middle-earth's (/#/lotr-lab) and 7 Wonders Duel's (/#/duel-lab)
// labs share it; the DC lab (DcMotionLab.tsx) came first and has its own.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, Dispatch, MutableRefObject, ReactNode, SetStateAction } from 'react'

export interface LabStep<S> { wait: number; run: (st: S) => S | null }
export interface LabEntry<S> {
  id: string
  title: string
  /** what to look for */
  note: string
  group: string
  build: () => S
  steps: LabStep<S>[]
}

export interface LabTable<S> {
  entry: LabEntry<S>
  st: S
  setSt: Dispatch<SetStateAction<S>>
  stRef: MutableRefObject<S>
  /** counts each load: a new one remounts the screen, so nothing of the last situation carries over */
  round: number
  msg: string
  load: (id: string) => void
  run: () => void
  open: boolean
  setOpen: (o: boolean) => void
}

export function useLabTable<S>(entries: LabEntry<S>[], initial?: string): LabTable<S> {
  const [id, setId] = useState(initial ?? entries[0].id)
  const entry = entries.find(e => e.id === id) ?? entries[0]
  const [st, setSt] = useState<S>(() => entry.build())
  const [round, setRound] = useState(0)
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState(true)
  const stRef = useRef(st)
  stRef.current = st
  const timers = useRef<number[]>([])
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }
  useEffect(() => clear, [])
  function load(next: string) {
    clear()
    const e = entries.find(x => x.id === next) ?? entries[0]
    setId(e.id); setSt(e.build()); setMsg(''); setRound(r => r + 1)
  }
  function run() {
    load(entry.id)
    setOpen(false)
    let t = 300
    entry.steps.forEach((step, i) => {
      t += step.wait
      timers.current.push(window.setTimeout(() => {
        const next = step.run(stRef.current)
        if (next) setSt(next)
        else setMsg(`Step ${i + 1} couldn't run from here.`)
      }, t))
    })
  }
  return { entry, st, setSt, stRef, round, msg, load, run, open, setOpen }
}

const btn: CSSProperties = { minHeight: 36, padding: '0 12px', borderRadius: 8, border: '1.5px solid #2b2119', background: '#f6eedb', color: '#2b2119', fontWeight: 700, fontSize: 14, cursor: 'pointer' }

export function MotionLabPanel<S>({ title, lab, entries, seats, me, onSeat, auto, onAuto, extra, guide, notes }: {
  title: string; lab: LabTable<S>; entries: LabEntry<S>[]
  seats: { id: string; name: string }[]; me: string; onSeat: (id: string) => void
  auto: boolean; onAuto: (on: boolean) => void
  extra?: ReactNode
  /** over the panel's own controls: where you are in the changes lab */
  guide?: ReactNode
  /** under Run: what to look for, however long, with Run still in reach */
  notes?: ReactNode
}) {
  const groups = [...new Set(entries.map(e => e.group))]
  const hide = <button style={btn} onClick={() => lab.setOpen(false)}>Hide</button>
  const runRow = (
    <div style={{ display: 'flex', gap: 8 }}>
      <button style={{ ...btn, flex: 1, background: lab.entry.steps.length ? '#f4cd4b' : '#f6eedb', opacity: lab.entry.steps.length ? 1 : 0.5 }} disabled={!lab.entry.steps.length} onClick={lab.run}>▶ Run</button>
      <button style={btn} onClick={() => lab.load(lab.entry.id)}>↺ Reset</button>
      {guide && hide}
    </div>
  )
  if (!lab.open) {
    return (
      <button data-sfx-ignore="" onClick={() => lab.setOpen(true)} aria-label="Open the motion lab"
        style={{ position: 'fixed', left: 0, top: '42%', zIndex: 95, writingMode: 'vertical-rl', padding: '12px 6px', borderRadius: '0 8px 8px 0',
          border: '2px solid #2b2119', borderLeft: 0, background: '#f4cd4b', color: '#2b2119', fontWeight: 800, fontSize: 12, letterSpacing: '.1em', cursor: 'pointer' }}>
        LAB
      </button>
    )
  }
  return (
    <div data-sfx-ignore="" style={{ position: 'fixed', left: 8, right: 8, bottom:'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 8px)', zIndex: 95,
      background: 'rgba(246,238,219,.97)', border: '2px solid #2b2119', borderRadius: 12, boxShadow: '0 6px 24px rgba(0,0,0,.35)', padding: 10,
      display: 'flex', flexDirection: 'column', gap: 8, fontFamily: 'system-ui, sans-serif', color: '#2b2119', maxHeight: '60%', overflowY: 'auto' }}>
      {guide}
      {guide && runRow}
      {notes}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {!guide && <button style={btn} onClick={() => { window.location.hash = '#/labs' }}>‹ Labs</button>}
        <strong style={{ flex: 1, fontSize: 15 }}>{title}</strong>
        {!guide && hide}
      </div>
      <select value={lab.entry.id} onChange={e => lab.load(e.target.value)} style={{ ...btn, width: '100%' }}>
        {groups.map(g => (
          <optgroup key={g} label={g}>
            {entries.filter(e => e.group === g).map(e => <option key={e.id} value={e.id}>{e.title}</option>)}
          </optgroup>
        ))}
      </select>
      <div style={{ fontSize: 13, lineHeight: 1.35 }}>{lab.entry.note}</div>
      {lab.msg ? <div style={{ fontSize: 13, color: '#b30006', fontWeight: 700 }}>{lab.msg}</div> : null}
      {!guide && runRow}
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', fontSize: 13 }}>
        <span>Watch as</span>
        {seats.map(s => (
          <button key={s.id} style={{ ...btn, minHeight: 30, padding: '0 9px', background: me === s.id ? '#2b2119' : '#f6eedb', color: me === s.id ? '#f6eedb' : '#2b2119' }}
            onClick={() => onSeat(s.id)}>{s.name}</button>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 14, fontSize: 13, flexWrap: 'wrap' }}>
        <label><input type="checkbox" checked={auto} onChange={e => onAuto(e.target.checked)} /> The other seat keeps playing</label>
        {extra}
      </div>
      <div style={{ fontSize: 12, opacity: 0.75 }}>Local only: nothing is saved. The other seat always answers its own choices. You can also play by hand.</div>
    </div>
  )
}
