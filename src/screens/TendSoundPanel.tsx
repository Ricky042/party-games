// The Tend lab's SOUND panel: a pill at the bottom right that opens a sheet with the sound settings, the ambience beds
// (the valley and the songs), a live cue log and a button for every cue in the pack, grouped as the pack groups them.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { audioRunning, onCue } from '../audio/engine'
import type { CueEvent } from '../audio/engine'
import { cue, startAudio } from '../audio/useSound'
import tendPack from '../audio/packs/tend'
import { TEND_BEDS, TEND_SONG_BEDS } from '../audio/derive/tendCues'
import { SoundSettingsRows } from '../components/SoundSettingsRows'
import type { SoundSkin } from '../components/SoundSettingsRows'
import { AmbienceRows } from '../components/AmbienceRows'
import { TEND, TEND_FONT } from '../components/tend/theme'

const AMB = [{ id: 'tend', names: [...TEND_BEDS, ...TEND_SONG_BEDS] }]
const LOG_MAX = 25

const label: CSSProperties = { fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 12, letterSpacing: '.12em' }
const body: CSSProperties = { fontFamily: TEND_FONT.ui, fontSize: 15 }
const small: CSSProperties = { fontFamily: TEND_FONT.ui, fontSize: 13 }
const SKIN: SoundSkin = { text: TEND.paperText, muted: TEND.paperTextSoft, line: TEND.fieldEdge, on: TEND.mint, track: TEND.fieldEdge, label, body, small }

const chip: CSSProperties = {
  appearance: 'none', minHeight: 40, padding: '0 12px', borderRadius: 10, cursor: 'pointer', fontFamily: TEND_FONT.ui, fontWeight: 700, fontSize: 13,
  background: TEND.fieldRaised, color: TEND.paperText, border: `1.5px solid ${TEND.fieldEdge}`,
}
const head: CSSProperties = { ...label, color: TEND.paperTextSoft, margin: '14px 0 6px' }

export function TendSoundPanel() {
  const [open, setOpen] = useState(false)
  const [running, setRunning] = useState(audioRunning())
  const [log, setLog] = useState<(CueEvent & { k: number })[]>([])
  const [t0, setT0] = useState(Date.now())
  const k = useRef(0)
  const [group, setGroup] = useState<string | null>(null)
  useEffect(() => { startAudio() }, [])
  useEffect(() => onCue(e => setLog(l => [{ ...e, k: ++k.current }, ...l].slice(0, LOG_MAX))), [])
  useEffect(() => {
    const id = window.setInterval(() => setRunning(audioRunning()), 400)
    return () => window.clearInterval(id)
  }, [])
  const bottom = 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 8px)'
  if (!open) {
    return (
      <button type="button" data-sfx-ignore="" aria-label="Open the sound panel" onClick={() => setOpen(true)}
        style={{ ...chip, position: 'fixed', bottom, right: 8, zIndex: 96, letterSpacing: '.1em' }}>
        SOUND{running ? '' : ' (tap)'}{log.length ? ` · ${log.length}` : ''}
      </button>
    )
  }
  return (
    <div data-sfx-ignore="" style={{ position: 'fixed', bottom, left: 8, right: 8, zIndex: 96, maxHeight: '62%', display: 'flex', flexDirection: 'column', background: TEND.field, color: TEND.paperText, border: `1.5px solid ${TEND.fieldEdge}`, borderRadius: 12, boxShadow: '0 6px 24px rgba(0,0,0,.5)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 12px', flex: 'none' }}>
        <b style={{ ...label, color: TEND.paperTextSoft, flex: 1 }}>SOUND</b>
        <button type="button" style={chip} onClick={() => { setLog([]); setT0(Date.now()) }}>Clear</button>
        <button type="button" style={chip} onClick={() => setOpen(false)}>Close</button>
      </div>
      <div style={{ overflowY: 'auto', overscrollBehavior: 'contain', padding: '0 12px 12px' }}>
        {!running && <p style={{ ...small, margin: '0 0 8px', padding: '6px 8px', border: `1px dashed ${TEND.mintDim}`, borderRadius: 8 }}>Tap once to enable sound. Nothing plays until the first tap.</p>}
        <SoundSettingsRows skin={SKIN} game="tend" />
        <h3 style={head}>AMBIENCE</h3>
        <AmbienceRows packs={AMB} ink={TEND.paperText} />
        <h3 style={head}>LIVE LOG · last {LOG_MAX}</h3>
        <div role="log" style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, lineHeight: '17px' }}>
          {log.length === 0 && <div style={{ color: TEND.paperTextSoft }}>Play on the sheet or audition below: each cue lands here.</div>}
          {log.map(e => (
            <div key={e.k} style={{ display: 'flex', gap: 10, opacity: e.played ? 1 : 0.4 }}>
              <span style={{ color: TEND.paperTextSoft, flex: 'none', width: 58 }}>{`+${(Math.max(0, e.at - t0) / 1000).toFixed(2)}s`}</span>
              <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>{e.pack}:{e.cue}{e.played ? '' : ' (silent)'}</span>
            </div>
          ))}
        </div>
        <h3 style={head}>AUDITION A CUE</h3>
        {(tendPack.groups ?? []).map(g => (
          <div key={g.label} style={{ marginBottom: 6 }}>
            <button type="button" aria-expanded={group === g.label} style={{ ...chip, width: '100%', textAlign: 'left' }} onClick={() => setGroup(x => (x === g.label ? null : g.label))}>
              {group === g.label ? '▾' : '▸'} {g.label} · {g.cues.length}
            </button>
            {group === g.label && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 6 }}>
                {g.cues.map(c => <button key={c} type="button" style={chip} onClick={() => cue('tend', c)}>{c}</button>)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
