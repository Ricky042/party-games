// Sound and haptics settings rows: mute, sound volume, ambience volume, haptics, and a test button. A slider at 0 is off
// (a crossed speaker, "Off"). Used in the You
// sheet and in each game's menu (a game passes its own skin so the rows wear that game's look).

import type { CSSProperties } from 'react'
import { C, T, chalkA } from '../design/tokens'
import { setAudioSettings, useAudioSettings } from '../audio/settings'
import { cue } from '../audio/useSound'
import { haptic } from '../audio/haptics'

export interface SoundSkin {
  /** Main text and the filled part of a switch or slider. */
  text: string
  /** Quiet text. */
  muted: string
  /** Row dividers. */
  line: string
  /** The "on" colour of a switch. */
  on: string
  /** The knob and the off track. */
  track: string
  /** The knob when a switch is on (default near-black, for light "on" colours). */
  knob?: string
  label: CSSProperties
  body: CSSProperties
  small: CSSProperties
}

const homeSkin: SoundSkin = {
  text: C.chalk,
  muted: C.smoke,
  line: chalkA(0.08),
  on: C.chalk,
  track: chalkA(0.18),
  label: T.label,
  body: T.body,
  small: T.small,
}

function Switch({ on, onChange, label, skin }: { on: boolean; onChange: (v: boolean) => void; label: string; skin: SoundSkin }) {
  return (
    <button
      role="switch"
      data-sfx="none"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      style={{ flex: 'none', width: 62, height: 44, border: 0, padding: 0, cursor: 'pointer', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      <span style={{ width: 50, height: 30, borderRadius: 15, padding: 3, boxSizing: 'border-box', background: on ? skin.on : skin.track, display: 'flex', alignItems: 'center', justifyContent: on ? 'flex-end' : 'flex-start', transition: 'background .15s' }}>
        <span style={{ width: 24, height: 24, borderRadius: 12, background: on ? (skin.knob ?? '#111') : skin.muted }} />
      </span>
    </button>
  )
}

function Row({ title, note, children, skin }: { title: string; note?: string; children: React.ReactNode; skin: SoundSkin }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 56, padding: '8px 0', borderBottom: `1px solid ${skin.line}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...skin.body, color: skin.text }}>{title}</div>
        {note ? <div style={{ ...skin.small, color: skin.muted }}>{note}</div> : null}
      </div>
      {children}
    </div>
  )
}

/** A speaker: waves while it plays, a cross when that part is off (its slider at 0, or all sound off). */
function Speaker({ off, color }: { off: boolean; color: string }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill={color} />
      {off ? (
        <path d="M15.5 9.5l5 5M20.5 9.5l-5 5" stroke={color} strokeWidth="1.9" strokeLinecap="round" fill="none" />
      ) : (
        <>
          <path d="M15.2 9.2a4 4 0 0 1 0 5.6" stroke={color} strokeWidth="1.9" strokeLinecap="round" fill="none" />
          <path d="M17.8 6.8a7.4 7.4 0 0 1 0 10.4" stroke={color} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        </>
      )}
    </svg>
  )
}

/** A volume slider. All the way down is off: the engine draws and schedules nothing for that part. */
function Slider({ value, onChange, label, skin, disabled }: { value: number; onChange: (v: number) => void; label: string; skin: SoundSkin; disabled?: boolean }) {
  const pct = Math.round(value * 100)
  const off = disabled || pct <= 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none', opacity: disabled ? 0.4 : 1 }}>
      <Speaker off={off} color={off ? skin.muted : skin.text} />
      <input
        type="range"
        min={0}
        max={100}
        value={pct}
        aria-label={label}
        aria-valuetext={pct <= 0 ? 'Off' : pct + '%'}
        disabled={disabled}
        onChange={e => onChange(Number(e.target.value) / 100)}
        style={{ width: 120, height: 44, margin: 0, accentColor: skin.on }}
      />
    </div>
  )
}

/** A row's note: "Off" once its slider is all the way down. */
const noteFor = (v: number, note?: string) => (Math.round(v * 100) <= 0 ? 'Off' : note)

export type MixRow = { id: 'ui' | 'play' | 'score'; title: string; note?: string }

export function SoundSettingsRows({ skin = homeSkin, game = 'shared', mix, ambienceNote }: { skin?: SoundSkin; game?: string; mix?: MixRow[]; ambienceNote?: string }) {
  const s = useAudioSettings()
  return (
    <div>
      <Row title="Sound" note={s.muted ? 'Off' : 'Sound effects and music'} skin={skin}>
        <Switch on={!s.muted} onChange={on => { setAudioSettings({ muted: !on }); if (on) setTimeout(() => cue(game, 'toggle'), 30) }} label="Sound" skin={skin} />
      </Row>
      <Row title="Volume" note={s.muted ? undefined : noteFor(s.sfx)} skin={skin}>
        <Slider value={s.sfx} disabled={s.muted} onChange={v => setAudioSettings({ sfx: v })} label="Sound volume" skin={skin} />
      </Row>
      <Row title="Ambience" note={noteFor(s.ambience, ambienceNote ?? (mix ? 'The river and night air' : 'Background loops in board games'))} skin={skin}>
        <Slider value={s.ambience} disabled={s.muted} onChange={v => setAudioSettings({ ambience: v })} label="Ambience volume" skin={skin} />
      </Row>
      {mix?.map(m => (
        <Row key={m.id} title={m.title} note={noteFor(s[m.id], m.note)} skin={skin}>
          <Slider value={s[m.id]} disabled={s.muted} onChange={v => setAudioSettings({ [m.id]: v })} label={m.title + ' volume'} skin={skin} />
        </Row>
      ))}
      <Row title="Vibration" note="iPhones only tick on taps" skin={skin}>
        <Switch on={s.haptics} onChange={on => { setAudioSettings({ haptics: on }); if (on) setTimeout(() => haptic('confirm'), 30) }} label="Vibration" skin={skin} />
      </Row>
      <div style={{ paddingTop: 10 }}>
        <button
          data-sfx="none"
          onClick={() => { cue(game, 'yourTurn') }}
          style={{ ...skin.body, color: skin.text, background: 'transparent', border: `1px solid ${skin.line}`, borderRadius: 10, minHeight: 44, padding: '0 16px', cursor: 'pointer' }}
        >
          Test sound
        </button>
      </div>
    </div>
  )
}
