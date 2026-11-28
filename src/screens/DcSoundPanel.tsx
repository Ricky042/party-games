// The DC lab's SOUND panel: a tab on the right edge that opens to the volumes, the ambience beds, a live log of the cues the
// screens play (time since the scenario began, pack:cue, dimmed when it made no sound) and a button for every cue in the pack.
// It sits over the middle of the screen, clear of the top bar and the menu button, and every button in it is data-sfx-ignore.
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { audioRunning, onCue } from '../audio/engine'
import type { CueEvent } from '../audio/engine'
import { cue, startAudio } from '../audio/useSound'
import {
  DC_BEDS, DC_BN_CUES, DC_COUNT_CUES, DC_CORPS, DC_JLD_CUES, DC_NEWS_CUES, DC_SCORE_CUES, DC_TABLE_CUES, DC_UI_CUES, DC_VARIANTS, DC_WOL_CUES,
  commanderCue, defeatCue, heroCue, ringCue, villainCue,
} from '../audio/derive/dcCues'
import { SoundSettingsRows } from '../components/SoundSettingsRows'
import type { SoundSkin } from '../components/SoundSettingsRows'
import { AmbienceRows } from '../components/AmbienceRows'
import { DC_MIX } from '../components/dc/SoundView'
import { BN_HEROES, BN_REVISED_HEROES, BN_SUPER_VILLAINS } from '../data/dcBnCards'
import { SUPER_HEROES, SUPER_VILLAINS } from '../data/dcCards'
import { JLD_CHARACTERS, JLD_NEMESES } from '../data/dcJldCards'
import { WL_COMMANDERS, WL_HEROES, WL_SUPER_VILLAINS } from '../data/dcWolCards'

const AMB = [{ id: 'dc', names: [...DC_BEDS] as string[] }]
const LOG_MAX = 25
const INK = '#2b2119', PAPER = '#f6eedb', GOLD = '#f4cd4b'

type Named = { id: string; name?: string }
const uniq = (list: Named[]) => [...new Map(list.map(x => [x.id, x])).values()]
const heroes = uniq([...SUPER_HEROES, ...BN_HEROES, ...BN_REVISED_HEROES, ...WL_HEROES, ...JLD_CHARACTERS] as Named[])
const villains = uniq([...SUPER_VILLAINS, ...BN_SUPER_VILLAINS, ...WL_SUPER_VILLAINS, ...JLD_NEMESES] as Named[])

/** [group name, [cue, label][]] */
const GROUPS: [string, [string, string][]][] = [
  ['UI', DC_UI_CUES.map(c => [c, c])],
  ['Table', DC_TABLE_CUES.map(c => [c, c])],
  ['News', DC_NEWS_CUES.map(c => [c, c])],
  ['Blackest Night', DC_BN_CUES.map(c => [c, c])],
  ['Justice League Dark', DC_JLD_CUES.map(c => [c, c])],
  ['War of Light', DC_WOL_CUES.map(c => [c, c])],
  ['Commanders called', (WL_COMMANDERS as Named[]).map(c => [commanderCue(c.id), c.name ?? c.id])],
  ['Super-Villains defeated', (WL_SUPER_VILLAINS as Named[]).map(v => [defeatCue(v.id), v.name ?? v.id])],
  ['Getting attacked', ['incoming@wol', 'hitYou@wol', 'clang@wol'].map(c => [c, c])],
  ['Corps rings (far off in the bed)', DC_CORPS.map(c => [ringCue(c), c])],
  ['Final count', DC_COUNT_CUES.map(c => [c, c])],
  ['Scores', DC_SCORE_CUES.map(c => [c, c])],
  ['Variants', Object.entries(DC_VARIANTS).flatMap(([f, names]) => names.map(n => [`${n}@${f}`, `${n}@${f}`] as [string, string]))],
  ['Heroes', heroes.map(h => [heroCue(h.id), h.name ?? h.id])],
  ['Villains', villains.map(v => [villainCue(v.id), v.name ?? v.id])],
]

const PANEL_SKIN: SoundSkin = {
  text: INK, muted: '#5a5446', line: 'rgba(0,0,0,.15)', on: INK, track: 'rgba(0,0,0,.2)',
  label: { fontSize: 12, fontWeight: 800, letterSpacing: '.1em' }, body: { fontSize: 15, fontWeight: 700 }, small: { fontSize: 12 },
}
const chip: CSSProperties = { minHeight: 40, padding: '0 12px', borderRadius: 10, border: `1.5px solid ${INK}`, background: PAPER, color: INK, cursor: 'pointer', fontSize: 13, fontWeight: 700 }
const head: CSSProperties = { margin: '12px 0 6px', fontSize: 12, fontWeight: 800, letterSpacing: '.1em', color: INK }

/** `+1.23s` for the time since `t0`. */
export const sinceLabel = (at: number, t0: number) => `+${(Math.max(0, at - t0) / 1000).toFixed(2)}s`

/** `round` changes when the lab starts a scenario: the log's clock starts again then. */
export function DcSoundPanel({ round }: { round: number }) {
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
  if (!open) {
    return (
      <button type="button" data-sfx-ignore="" aria-label="Open the sound panel" onClick={() => setOpen(true)}
        style={{ position: 'fixed', right: 0, top: '42%', zIndex: 96, writingMode: 'vertical-rl', padding: '12px 6px', borderRadius: '8px 0 0 8px', border: `2px solid ${INK}`, borderRight: 0,
          background: '#8fd3d0', color: INK, fontWeight: 800, fontSize: 12, letterSpacing: '.1em', cursor: 'pointer' }}>
        SOUND{running ? '' : ' (tap)'}{log.length ? ` · ${log.length}` : ''}
      </button>
    )
  }
  return (
    <div data-sfx-ignore="" style={{ position: 'fixed', left: 8, right: 8, top: 'calc(var(--dc-safe-top, var(--pg-safe-top, env(safe-area-inset-top, 0px))) + 96px)', bottom: 'calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 84px)',
      zIndex: 96, display: 'flex', flexDirection: 'column', background: 'rgba(246,238,219,.98)', color: INK, border: `2px solid ${INK}`, borderRadius: 12, boxShadow: '0 6px 24px rgba(0,0,0,.4)', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px 6px 12px', flex: 'none' }}>
        <b style={{ flex: 1, fontSize: 13, letterSpacing: '.1em' }}>SOUND</b>
        <button type="button" style={chip} onClick={() => setLog([])}>Clear</button>
        <button type="button" style={{ ...chip, background: GOLD }} onClick={() => setOpen(false)}>Close</button>
      </div>
      <div style={{ overflowY: 'auto', overscrollBehavior: 'contain', padding: '0 12px 12px' }}>
        {!running && <p style={{ margin: '0 0 8px', padding: '6px 8px', border: `1px dashed ${INK}`, borderRadius: 8, fontSize: 13 }}>Tap once to enable sound. Nothing plays until the first tap.</p>}
        <SoundSettingsRows game="dc" mix={DC_MIX} skin={PANEL_SKIN} ambienceNote="Gotham at night, the Crypt, the House of Mystery, the Lantern hum" />
        <h3 style={head}>AMBIENCE</h3>
        <AmbienceRows ink={INK} packs={AMB} />
        <h3 style={head}>LIVE LOG · last {LOG_MAX}</h3>
        <div role="log" style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12, lineHeight: '17px' }}>
          {log.length === 0 && <div style={{ opacity: 0.6 }}>Pick a scenario or tap the table: each cue lands here.</div>}
          {log.map(e => (
            <div key={e.k} style={{ display: 'flex', gap: 10, opacity: e.played ? 1 : 0.4 }}>
              <span style={{ flex: 'none', width: 58, opacity: 0.6 }}>{sinceLabel(e.at, t0)}</span>
              <span>{e.pack}:{e.cue}{e.played ? '' : ' (silent)'}</span>
            </div>
          ))}
        </div>
        <h3 style={head}>AUDITION A CUE</h3>
        {GROUPS.map(([name, cues]) => (
          <div key={name} style={{ marginBottom: 6 }}>
            <button type="button" aria-expanded={group === name} style={{ ...chip, width: '100%', textAlign: 'left' }} onClick={() => setGroup(g => (g === name ? null : name))}>
              {group === name ? '▾' : '▸'} {name} · {cues.length}
            </button>
            {group === name && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 6 }}>
                {cues.map(([c, label]) => <button key={c} type="button" style={chip} onClick={() => cue('dc', c)}>{label}</button>)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
