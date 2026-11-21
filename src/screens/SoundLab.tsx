// The sound lab at /#/sound-lab: every pack and every cue as a button, with its haptic, to judge each game's sound by ear.

import { useEffect, useState } from 'react'
import { loadAllPacks } from '../audio/packs'
import { sharedPack } from '../audio/packs/shared'
import type { SoundPack } from '../audio/types'
import { cue, startAudio } from '../audio/useSound'
import { haptic } from '../audio/haptics'
import { HAPTIC_PATTERNS } from '../audio/haptics'
import type { HapticId } from '../audio/types'
import { SoundSettingsRows } from '../components/SoundSettingsRows'
import { AmbienceRows } from '../components/AmbienceRows'
import { C, T, chalkA } from '../design/tokens'

const btn = {
  minHeight: 44,
  padding: '0 14px',
  borderRadius: 10,
  border: `1px solid ${chalkA(0.2)}`,
  background: chalkA(0.06),
  color: C.chalk,
  cursor: 'pointer',
  ...T.small,
} as const

export default function SoundLab() {
  const [packs, setPacks] = useState<SoundPack[]>([sharedPack])
  useEffect(() => {
    startAudio()
    let live = true
    void loadAllPacks().then(ps => { if (live) setPacks([sharedPack, ...ps]) })
    return () => { live = false }
  }, [])

  const amb = packs.filter(p => p.ambience).map(p => ({ id: p.id, names: Object.keys(p.ambience!) }))
  return (
    <div style={{ minHeight: 'var(--pg-app-h, 100vh)', background: C.ink, color: C.chalk, padding: 'calc(var(--pg-safe-top, env(safe-area-inset-top, 0px)) + 16px) 16px calc(var(--pg-safe-bottom, env(safe-area-inset-bottom, 0px)) + 24px)', overflowY: 'auto' }}>
      <button type="button" style={{ ...btn, marginBottom: 12 }} onClick={() => { window.location.hash = '#/' }}>‹ Back</button>
      <h1 style={{ ...T.label, color: C.smoke, margin: '0 0 12px' }}>SOUND LAB</h1>
      <p style={{ ...T.small, color: C.smoke, margin: '0 0 16px' }}>Tap a cue to hear it (and feel it, where the phone can). Sound starts after your first tap.</p>

      <SoundSettingsRows />

      {amb.length > 0 && (
        <section style={{ marginTop: 24 }}>
          <h2 style={{ ...T.label, color: C.smoke, margin: '0 0 8px' }}>AMBIENCE</h2>
          <AmbienceRows packs={amb} />
        </section>
      )}

      {packs.map(pack => (
        <section key={pack.id} style={{ marginTop: 24 }}>
          <h2 style={{ ...T.label, color: C.smoke, margin: '0 0 8px' }}>{pack.id.toUpperCase()}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {Object.keys(pack.cues).map(name => (
              <button key={name} style={btn} onClick={() => cue(pack.id, name)}>
                {name}{pack.haptic?.[name] ? ` · ${pack.haptic[name]}` : ''}
              </button>
            ))}
          </div>
        </section>
      ))}

      <section style={{ marginTop: 24 }}>
        <h2 style={{ ...T.label, color: C.smoke, margin: '0 0 8px' }}>HAPTICS</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {(Object.keys(HAPTIC_PATTERNS) as HapticId[]).map(id => (
            <button key={id} style={btn} onClick={() => haptic(id)}>{id}</button>
          ))}
        </div>
      </section>
    </div>
  )
}
