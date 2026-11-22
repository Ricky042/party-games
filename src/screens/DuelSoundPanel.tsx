// The 7 Wonders Duel lab's SOUND panel: a pill at the top of the screen that opens to the volumes, a live log of the cues
// the screens play (time since the scenario began, pack:cue, dimmed when it made no sound) and a button for every cue in the pack.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { audioRunning, onCue } from '../audio/engine'
import type { CueEvent } from '../audio/engine'
import { cue, startAudio } from '../audio/useSound'
import { DUEL_BEAT_CUES, DUEL_MOMENT_CUES, DUEL_SHOW_CUES, DUEL_UI_CUES, DUEL_WONDER_IDS } from '../audio/derive/duelCues'
import { SoundSettingsRows } from '../components/SoundSettingsRows'
import { AmbienceRows } from '../components/AmbienceRows'
import { C, T, chalkA } from '../design/tokens'

const AMB = [{ id: 'duel', names: ['nile', 'sand', 'reeds', 'starlight', 'river'] }]
const LOG_MAX = 25

const GROUPS: [string, readonly string[]][] = [
  ['UI', DUEL_UI_CUES], ['Beats', DUEL_BEAT_CUES], ['Take show', DUEL_SHOW_CUES], ['Moments', DUEL_MOMENT_CUES],
  ['Wonders', DUEL_WONDER_IDS.map(id => `wonder:${id}`)],
]

const chip: CSSProperties = { minHeight: 40, padding: '0 12px', borderRadius: 10, border: `1px solid ${chalkA(0.2)}`, background: chalkA(0.06), color: C.chalk, cursor: 'pointer', ...T.small }

/** `+1.23s` for the time since `t0`. */
export const sinceLabel = (at: number, t0: number) => `+${(Math.max(0, at - t0) / 1000).toFixed(2)}s`

/** `round` changes when the lab starts a scenario: the log's clock starts again then. */
export function DuelSoundPanel({ round }: { round: number }) {
  const [open, setOpen] = useState(false)
  const [running, setRunning] = useState(audioRunning())
  const [log, setLog] = useState<(CueEvent & { k: number })[]>([])
  const [t0, setT0] = useState(Date.now())
  const k = useRef(0)
  const [group, setGroup] = useState<string | null>(null)
  useEffect(() => { startAudio() }, [])
  useEffect(() => { setT0(Date.now()) }, [round])
  useEffect(() => onCue(e => setLog(l => [{ ...e, k: ++k.current }, ...l].slice(0, LOG_MAX))), [])
  useEffect(() => {
    const id = window.setInterval(() => setRunning(audioRunning()), 400)
    return () => window.clearInterval(id)
  }, [])
  const top = 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 8px)'
  if (!open) {
    return (
      <button type="button" data-sfx-ignore="" aria-label="Open the sound panel" onClick={() => setOpen(true)}
        style={{ ...chip, position: 'fixed', top: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 56px)', right: 8, zIndex: 96, background: C.ink, fontWeight: 700, letterSpacing: '.1em' }}>
        SOUND{running ? '' : ' (tap)'}{log.length ? ` · ${log.length}` : ''}
      </button>
    )
  }
  return (
    <div data-sfx-ignore="" style={{ position: 'fixed', top, left: 8, right: 8, zIndex: 96, maxHeight: '48%', display: 'flex', flexDirection: 'column', background: C.ink, color: C.chalk, border: `1px solid ${chalkA(0.25)}`, borderRadius: 12, boxShadow: '0 6px 24px rgba(0,0,0,.5)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 12px', flex: 'none' }}>
        <b style={{ ...T.label, color: C.smoke, flex: 1 }}>SOUND</b>
        <button type="button" style={chip} onClick={() => setLog([])}>Clear</button>
        <button type="button" style={chip} onClick={() => setOpen(false)}>Close</button>
      </div>
      <div style={{ overflowY: 'auto', overscrollBehavior: 'contain', padding: '0 12px 12px' }}>
        {!running && <p style={{ ...T.small, color: C.chalk, margin: '0 0 8px', padding: '6px 8px', border: `1px dashed ${chalkA(0.4)}`, borderRadius: 8 }}>Tap once to enable sound. Nothing plays until the first tap.</p>}
        <SoundSettingsRows />
        <h3 style={{ ...T.label, color: C.smoke, margin: '12px 0 6px' }}>AMBIENCE</h3>
        <AmbienceRows packs={AMB} />
        <h3 style={{ ...T.label, color: C.smoke, margin: '12px 0 6px' }}>LIVE LOG · last {LOG_MAX}</h3>
        <div role="log" style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, lineHeight: '17px' }}>
          {log.length === 0 && <div style={{ color: C.smoke }}>Pick a scenario or tap the table: each cue lands here.</div>}
          {log.map(e => (
            <div key={e.k} style={{ display: 'flex', gap: 10, opacity: e.played ? 1 : 0.4 }}>
              <span style={{ color: C.smoke, flex: 'none', width: 58 }}>{sinceLabel(e.at, t0)}</span>
              <span>{e.pack}:{e.cue}{e.played ? '' : ' (silent)'}</span>
            </div>
          ))}
        </div>
        <h3 style={{ ...T.label, color: C.smoke, margin: '12px 0 6px' }}>AUDITION A CUE</h3>
        {GROUPS.map(([name, cues]) => (
          <div key={name} style={{ marginBottom: 6 }}>
            <button type="button" aria-expanded={group === name} style={{ ...chip, width: '100%', textAlign: 'left', fontWeight: 700 }} onClick={() => setGroup(g => (g === name ? null : name))}>
              {group === name ? '▾' : '▸'} {name} · {cues.length}
            </button>
            {group === name && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 6 }}>
                {cues.map(c => <button key={c} type="button" style={chip} onClick={() => cue('duel', c)}>{c.replace('wonder:', '')}</button>)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
