// Sound and haptics settings rows: mute, sound volume, ambience volume, haptics, and a test button. Used in the You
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

function Slider({ value, onChange, label, skin, disabled }: { value: number; onChange: (v: number) => void; label: string; skin: SoundSkin; disabled?: boolean }) {
  return (
    <input
      type="range"
      min={0}
      max={100}
      value={Math.round(value * 100)}
      aria-label={label}
      disabled={disabled}
      onChange={e => onChange(Number(e.target.value) / 100)}
      style={{ width: 120, height: 44, margin: 0, accentColor: skin.on, opacity: disabled ? 0.4 : 1 }}
    />
  )
}

export type MixRow = { id: 'ui' | 'play' | 'score'; title: string; note?: string }

export function SoundSettingsRows({ skin = homeSkin, game = 'shared', mix, ambienceNote }: { skin?: SoundSkin; game?: string; mix?: MixRow[]; ambienceNote?: string }) {
  const s = useAudioSettings()
  return (
    <div>
      <Row title="Sound" note={s.muted ? 'Off' : 'Sound effects and music'} skin={skin}>
        <Switch on={!s.muted} onChange={on => { setAudioSettings({ muted: !on }); if (on) setTimeout(() => cue(game, 'toggle'), 30) }} label="Sound" skin={skin} />
      </Row>
      <Row title="Volume" skin={skin}>
        <Slider value={s.sfx} disabled={s.muted} onChange={v => setAudioSettings({ sfx: v })} label="Sound volume" skin={skin} />
      </Row>
      <Row title="Ambience" note={ambienceNote ?? (mix ? 'The river and night air' : 'Background loops in board games')} skin={skin}>
        <Slider value={s.ambience} disabled={s.muted} onChange={v => setAudioSettings({ ambience: v })} label="Ambience volume" skin={skin} />
      </Row>
      {mix?.map(m => (
        <Row key={m.id} title={m.title} note={m.note} skin={skin}>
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
